"use client";

import { useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import api from "@/lib/api";
import { adminPageInfo, adminRows } from "@/lib/query-results";
import { useAdminTenantReadQuery } from "@/features/admin/queries";
import { unwrapEntity, unwrapMessage, unwrapMeta } from "@/lib/apiEnvelope";
import type {
  OrderItem,
  OrderStatusUpdate,
} from "@/components/admin/OrderDetailDialog";

type OrderWriteError = {
  response?: { status?: number; data?: { message?: string; code?: string } };
} | null;

const isAmbiguousWriteError = (error: unknown) => {
  const status = (error as OrderWriteError)?.response?.status;
  return typeof status !== "number" || status === 0 || status >= 500;
};

const errorMessage = (error: unknown, fallback: string) =>
  (error as OrderWriteError)?.response?.data?.message || fallback;

const errorCode = (error: unknown) =>
  (error as OrderWriteError)?.response?.data?.code;

const isStaleMoneyError = (error: unknown) => {
  const code = errorCode(error);
  return (
    code === "already_collected" ||
    code === "already_remitted" ||
    code === "already_paid"
  );
};

const staleMoneyActions = (error: unknown) => {
  const code = errorCode(error);
  if (code === "already_collected") return ["record_cod_collection"];
  if (code === "already_remitted") return ["record_cod_remittance"];
  if (code === "already_paid") {
    return ["record_cod_collection", "record_cod_remittance"];
  }
  return [];
};

const syncFailureMessage =
  "Không thể đồng bộ lại đơn hàng. Vui lòng mở lại đơn hàng để kiểm tra.";
const staleMoneySyncMessage =
  "Đơn hàng đã thay đổi. Đã đồng bộ lại trạng thái.";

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
  const urlStatus = searchParams.get("status");
  const urlCodPending = searchParams.get("cod_pending_remittance") === "1";
  const initialTab = urlStatus && ["open", "confirmed", "completed", "cancelled"].includes(urlStatus) ? urlStatus : "all";
  const [activeTab, setActiveTab] = useState(initialTab);
  const [codPendingRemittance, setCodPendingRemittance] = useState(urlCodPending);
  const routeFilterKey = JSON.stringify([initialTab, urlCodPending]);
  const [previousRouteFilterKey, setPreviousRouteFilterKey] = useState(routeFilterKey);
  const [search, setSearch] = useState("");
  const [financialFilter, setFinancialFilter] = useState("");
  const [fulfillmentFilter, setFulfillmentFilter] = useState("");
  const [page, setPage] = useState(1);
  if (previousRouteFilterKey !== routeFilterKey) {
    setPreviousRouteFilterKey(routeFilterKey);
    setActiveTab(initialTab);
    setCodPendingRemittance(urlCodPending);
    setPage(1);
  }
  const updateUrlFilters = (status: string, cod: boolean) => {
    const next = new URLSearchParams(searchParams.toString());
    if (status !== "all") next.set("status", status); else next.delete("status");
    if (cod) next.set("cod_pending_remittance", "1"); else next.delete("cod_pending_remittance");
    if (next.toString() === searchParams.toString()) return;
    router.replace(next.size ? `${pathname}?${next}` : pathname, { scroll: false });
  };
  const changeActiveTab = (status: string) => {
    setActiveTab(status);
    updateUrlFilters(status, codPendingRemittance);
  };
  const changeCodPendingRemittance = (pending: boolean) => {
    setCodPendingRemittance(pending);
    updateUrlFilters(activeTab, pending);
  };
  const clearFilters = () => {
    setActiveTab("all");
    setCodPendingRemittance(false);
    setSearch("");
    setFinancialFilter("");
    setFulfillmentFilter("");
    setPage(1);
    updateUrlFilters("all", false);
  };

  const [selectedOrder, setSelectedOrder] = useState<OrderItem | null>(null);
  const [isUpdating, setIsUpdating] = useState(false);
  const writeInFlightRef = useRef(false);

  const params: Record<string, string | number> = {};
  if (page > 1) params.page = page;
  if (activeTab !== "all") params.status = activeTab;
  if (search) params.search = search;
  if (financialFilter) params.financial_status = financialFilter;
  if (codPendingRemittance) params.cod_pending_remittance = 1;
  if (fulfillmentFilter) params.fulfillment_status = fulfillmentFilter;

  const ordersQuery = useAdminTenantReadQuery({
    resource: "orders", tenantId, params, enabled: canView && !accessLoading,
    parse: (data) => data,
  });
  const orders = adminRows<OrderItem>(ordersQuery.data);
  // The list rows do not carry COD evidence or allowed actions (they are
  // admin-detail-only). When a merchant opens a row or follows an orderId deep
  // link, fetch the full detail so the dialog can show evidence and only the
  // actions the backend allows. One query covers both entry points.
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
    enabled: canView && Boolean(tenantId) && openOrderId !== null,
    retry: false,
  });

  // The shared detail query also serves a selected row, so the orderId alert
  // must only expose retry/loading for the fetch that belongs to a valid
  // linked id. An invalid raw value (e.g. "abc") must never leak a row error.
  const linkedOrderRetryable = linkedId !== null && detailQuery.isError;
  const linkedOrderPending = linkedId !== null && detailQuery.isPending;

  const detailOrder =
    detailQuery.data ??
    (linkedId === null && tenantId && canView ? selectedOrder : null);
  const orderInDialog = detailOrder ? [detailOrder] : [];
  const isPending = (id: number) => isUpdating && openOrderId === id;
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
    search || financialFilter || fulfillmentFilter || codPendingRemittance || activeTab !== "all",
  );

  const mergeIntoOrder = (orderId: number, updates: Partial<OrderItem>) => {
    setSelectedOrder((order) =>
      order?.id === orderId ? { ...order, ...updates } : order,
    );
    queryClient.setQueryData<OrderItem>(
      ["admin-order-detail", tenantId, orderId],
      (order) => (order ? { ...order, ...updates } : order),
    );
  };

  const replaceOrder = (orderId: number, order: OrderItem) => {
    setSelectedOrder((current) => (current?.id === orderId ? order : current));
    queryClient.setQueryData<OrderItem>(
      ["admin-order-detail", tenantId, orderId],
      order,
    );
  };
  const refreshOrderQueries = async () => {
    await queryClient.cancelQueries({ queryKey: ["admin", "orders"] });
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["admin", "orders"] }),
      queryClient.invalidateQueries({ queryKey: ["products"] }),
      queryClient.invalidateQueries({ queryKey: ["categories"] }),
    ]);
  };

  const removeOrderActions = (orderId: number, actions: string[]) => {
    if (actions.length === 0) return;
    setSelectedOrder((order) =>
      order?.id === orderId && Array.isArray(order.allowed_actions)
        ? {
            ...order,
            allowed_actions: order.allowed_actions.filter(
              (action) => !actions.includes(action),
            ),
          }
        : order,
    );
    queryClient.setQueryData<OrderItem>(
      ["admin-order-detail", tenantId, orderId],
      (order) =>
        order && Array.isArray(order.allowed_actions)
          ? {
              ...order,
              allowed_actions: order.allowed_actions.filter(
                (action) => !actions.includes(action),
              ),
            }
          : order,
    );
  };

  const resyncOrder = async (orderId: number): Promise<boolean> => {
    let synced = false;
    try {
      const response = await api.get(`/admin/orders/${orderId}`, {
        headers: { "X-Tenant-Id": tenantId },
      });
      const fresh = unwrapEntity<OrderItem>(response.data);
      if (fresh) {
        replaceOrder(orderId, fresh);
        synced = true;
      }
    } catch {
      // Keep the last confirmed order when the resync GET fails.
    }
    await refreshOrderQueries().catch(() => undefined);
    return synced;
  };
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
          : detailQuery.isError
            ? (
                detailQuery.error as {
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
    if (writeInFlightRef.current) {
      throw new Error("Thao tác khác đang được xử lý.");
    }
    writeInFlightRef.current = true;
    setIsUpdating(true);
    try {
      const response = await api.post(`/admin/orders/${orderId}/cod/${kind}`, {
        reference: reference || null,
        amount_dong: amountDong,
      });
      const saved = unwrapEntity<Partial<OrderItem>>(response.data);
      if (saved) mergeIntoOrder(orderId, saved);
      toast.success(
        unwrapMessage(response.data) || "Đã ghi nhận sự kiện COD.",
      );
      const synced = await resyncOrder(orderId);
      if (!synced) {
        removeOrderActions(orderId, [
          "record_cod_collection",
          "record_cod_remittance",
        ]);
        toast.error(syncFailureMessage);
      }
    } catch (error: unknown) {
      const duplicate = isStaleMoneyError(error);
      if (isAmbiguousWriteError(error) || duplicate) {
        const synced = await resyncOrder(orderId);
        if (!synced) {
          const attempted =
            kind === "collection"
              ? "record_cod_collection"
              : "record_cod_remittance";
          removeOrderActions(orderId, [
            ...new Set([attempted, ...staleMoneyActions(error)]),
          ]);
        }
        toast.error(
          synced
            ? duplicate
              ? staleMoneySyncMessage
              : "Không xác nhận được phản hồi từ máy chủ. Đã đồng bộ lại đơn hàng."
            : syncFailureMessage,
        );
        return;
      }
      throw error;
    } finally {
      writeInFlightRef.current = false;
      setIsUpdating(false);
    }
  };
  const handleUpdateStatus = async (
    orderId: number,
    updates: OrderStatusUpdate,
  ) => {
    if (writeInFlightRef.current) return;
    writeInFlightRef.current = true;
    setIsUpdating(true);
    try {
      const response = await api.put(
        `/admin/orders/${orderId}/status`,
        updates,
      );
      const saved = unwrapEntity<Partial<OrderItem>>(response.data);
      if (saved) mergeIntoOrder(orderId, saved);
      toast.success(
        unwrapMessage(response.data) || "Cập nhật đơn hàng thành công!",
      );
      // A cancelled paid order may carry a newly created refund which is
      // only returned by the full detail endpoint, not the status response.
      if (updates.status === "cancelled") {
        if (!(await resyncOrder(orderId))) toast.error(syncFailureMessage);
      } else {
        await refreshOrderQueries().catch(() => undefined);
      }
    } catch (error: unknown) {
      const duplicate = isStaleMoneyError(error);
      if (isAmbiguousWriteError(error) || duplicate) {
        const synced = await resyncOrder(orderId);
        if (!synced) removeOrderActions(orderId, staleMoneyActions(error));
        toast.error(
          synced
            ? duplicate
              ? staleMoneySyncMessage
              : "Không xác nhận được phản hồi từ máy chủ. Đã đồng bộ lại đơn hàng."
            : syncFailureMessage,
        );
      } else {
        toast.error(errorMessage(error, "Cập nhật trạng thái thất bại"));
      }
    } finally {
      writeInFlightRef.current = false;
      setIsUpdating(false);
    }
  };
  return {
    rawOrderId,
    detailQuery,
    activeTab,
    setActiveTab: changeActiveTab,
    codPendingRemittance,
    setCodPendingRemittance: changeCodPendingRemittance,
    clearFilters,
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
    linkedOrderRetryable,
    linkedOrderPending,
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