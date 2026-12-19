"use client";

import { useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import api from "@/lib/api";
import { adminPageInfo } from "@/lib/query-results";
import { useAdminListQuery } from "@/features/admin/queries";
import { unwrapEntity, unwrapMessage, unwrapMeta } from "@/lib/apiEnvelope";
import {
  updateAdminRow,
  useAdminListMutation,
  useOptimisticAdminRows,
} from "@/lib/admin-list-mutations";
import type {
  OrderItem,
  OrderStatusUpdate,
} from "@/components/admin/OrderDetailDialog";
import { matchesOrder } from "./order-list-utils";

export default function useAdminOrders({
  tenantId,
  canView,
  accessLoading,
}: {
  tenantId: string | null;
  canView: boolean;
  accessLoading: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const rawOrderId = searchParams.get("orderId");
  const linkedId =
    rawOrderId &&
    /^[1-9]\d*$/.test(rawOrderId) &&
    Number.isSafeInteger(Number(rawOrderId))
      ? Number(rawOrderId)
      : null;
  const queryClient = useQueryClient();
  const detailKey = ["admin-order-detail", tenantId, linkedId] as const;
  const linkedOrderQuery = useQuery({
    queryKey: detailKey,
    queryFn: async ({ signal }) => {
      const response = await api.get(`/admin/orders/${linkedId}`, {
        signal,
        headers: { "X-Tenant-Id": tenantId },
      });
      const order = unwrapEntity<OrderItem>(response.data);
      if (!order) throw new Error("Missing order in response");
      return order;
    },
    enabled: canView && Boolean(tenantId) && linkedId !== null,
    retry: false,
  });
  const [activeTab, setActiveTab] = useState("all");
  const [search, setSearch] = useState("");
  const [financialFilter, setFinancialFilter] = useState("");
  const [fulfillmentFilter, setFulfillmentFilter] = useState("");
  const [page, setPage] = useState(1);

  const [selectedOrder, setSelectedOrder] = useState<OrderItem | null>(null);
  const [isUpdating, setIsUpdating] = useState(false);

  const params: Record<string, string | number> = {};
  if (page > 1) params.page = page;
  if (activeTab !== "all") params.status = activeTab;
  if (search) params.search = search;
  if (financialFilter) params.financial_status = financialFilter;
  if (fulfillmentFilter) params.fulfillment_status = fulfillmentFilter;

  const ordersQuery = useAdminListQuery("orders", params);
  const mutateOrder = useAdminListMutation<OrderItem>("orders", true);
  const { rows: orders, isPending } = useOptimisticAdminRows<OrderItem>(
    "orders",
    ordersQuery.data,
    params,
  );
  const effectiveOrder =
    tenantId && canView
      ? linkedId === null
        ? selectedOrder
        : linkedOrderQuery.data
      : null;

  // The list rows do not carry COD evidence or allowed actions (they are
  // admin-detail-only). When a merchant opens a row, fetch the full detail so
  // the dialog can show evidence and only the actions the backend allows.
  const openOrderId = linkedId ?? selectedOrder?.id ?? null;
  const detailQuery = useQuery({
    queryKey: ["admin-order-detail", tenantId, openOrderId],
    queryFn: async ({ signal }) => {
      const response = await api.get(`/admin/orders/${openOrderId}`, {
        signal,
        headers: { "X-Tenant-Id": tenantId },
      });
      const order = unwrapEntity<OrderItem>(response.data);
      if (!order) throw new Error("Missing order in response");
      return order;
    },
    enabled:
      canView &&
      Boolean(tenantId) &&
      openOrderId !== null &&
      linkedOrderQuery.data === undefined,
    retry: false,
  });

  const detailOrder =
    linkedOrderQuery.data ?? detailQuery.data ?? effectiveOrder;
  const { rows: orderInDialog } = useOptimisticAdminRows<OrderItem>(
    "orders",
    detailOrder ? [detailOrder] : [],
  );
  const pageInfo = adminPageInfo(ordersQuery.data);
  const statusCounts: Record<string, number> =
    (unwrapMeta(ordersQuery.data).status_counts as Record<string, number>) ?? {
      all: 0,
      open: 0,
      confirmed: 0,
      completed: 0,
      cancelled: 0,
    };
  const loading = ordersQuery.isLoading;
  const hasFilters = Boolean(
    search || financialFilter || fulfillmentFilter,
  );

  const removeOrderId = () => {
    if (rawOrderId === null) return;
    const nextParams = new URLSearchParams(searchParams.toString());
    nextParams.delete("orderId");
    router.replace(
      nextParams.size ? `${pathname}?${nextParams}` : pathname,
      { scroll: false },
    );
  };

  const closeOrder = () => {
    setSelectedOrder(null);
    removeOrderId();
  };

  const linkedOrderError =
    rawOrderId === null || accessLoading
      ? null
      : linkedId === null
        ? "Mã đơn hàng không hợp lệ."
        : !canView || !tenantId
          ? "Bạn không có quyền xem đơn hàng này."
          : linkedOrderQuery.isError
            ? (
                linkedOrderQuery.error as {
                  response?: { status?: number };
                }
              ).response?.status === 404
              ? "Không tìm thấy đơn hàng."
              : "Không tải được chi tiết đơn hàng."
            : null;

  const resetPage = () => setPage(1);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    resetPage();
  };

  const handleCodEvent = async (
    orderId: number,
    kind: "collection" | "remittance",
    reference: string | null,
    amountDong: number,
  ) => {
    if (isUpdating) return;
    setIsUpdating(true);
    try {
      const response = await api.post(`/admin/orders/${orderId}/cod/${kind}`, {
        reference: reference || null,
        amount_dong: amountDong,
      });
      const saved = unwrapEntity<OrderItem>(response.data);
      if (saved) {
        setSelectedOrder((order) => (order?.id === orderId ? saved : order));
        queryClient.setQueryData<OrderItem>(
          ["admin-order-detail", tenantId, orderId],
          saved,
        );
      }
      toast.success(
        unwrapMessage(response.data) || "Đã ghi nhận sự kiện COD.",
      );
    } finally {
      setIsUpdating(false);
    }
  };

  const handleUpdateStatus = async (
    orderId: number,
    updates: OrderStatusUpdate,
  ) => {
    if (isUpdating) return;
    setIsUpdating(true);
    const preview = updateAdminRow(
      orderId,
      (order: OrderItem) => ({ ...order, ...updates }),
      matchesOrder,
    );
    try {
      const response = await mutateOrder(
        orderId,
        preview,
        () => api.put(`/admin/orders/${orderId}/status`, updates),
        (result) => {
          const saved = unwrapEntity<Partial<OrderItem>>(result.data);
          return saved
            ? updateAdminRow(
                orderId,
                (order: OrderItem) => ({ ...order, ...saved }),
                matchesOrder,
              )
            : undefined;
        },
      );
      const saved = unwrapEntity<Partial<OrderItem>>(response.data);
      if (saved) {
        setSelectedOrder((order) =>
          order?.id === orderId ? { ...order, ...saved } : order,
        );
        queryClient.setQueryData<OrderItem>(
          ["admin-order-detail", tenantId, orderId],
          (order) => (order ? { ...order, ...saved } : order),
        );
      }
      toast.success(
        unwrapMessage(response.data) || "Cập nhật đơn hàng thành công!",
      );
    } catch (error: unknown) {
      toast.error(
        (error as { response?: { data?: { message?: string } } }).response
          ?.data?.message || "Cập nhật trạng thái thất bại",
      );
    } finally {
      setIsUpdating(false);
    }
  };

  return {
    rawOrderId,
    linkedOrderQuery,
    activeTab,
    setActiveTab,
    search,
    setSearch,
    financialFilter,
    setFinancialFilter,
    fulfillmentFilter,
    setFulfillmentFilter,
    page,
    setPage,
    setSelectedOrder,
    orderInDialog,
    orders,
    isPending,
    pageInfo,
    statusCounts,
    loading,
    isFetching: ordersQuery.isFetching,
    hasFilters,
    linkedOrderError,
    resetPage,
    handleSearchSubmit,
    handleCodEvent,
    handleUpdateStatus,
    removeOrderId,
    closeOrder,
    isUpdating,
    accessLoading,
    refetchOrders: ordersQuery.refetch,
  };
}
