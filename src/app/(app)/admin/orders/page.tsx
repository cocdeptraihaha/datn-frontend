"use client";

import { Suspense, useState } from "react";
import dynamic from "next/dynamic";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Eye, RefreshCw, Search, ShoppingBag } from "lucide-react";
import api from "@/lib/api";
import { adminPageInfo, useAdminListQuery, type ListParams } from "@/lib/queries";
import { unwrapEntity, unwrapMessage, unwrapMeta } from "@/lib/apiEnvelope";
import { updateAdminRow, useAdminListMutation, useOptimisticAdminRows } from "@/lib/admin-list-mutations";
import { toast } from "sonner";
import { TablePagination } from "@/components/admin/TablePagination";
import { useAdminAccess } from "@/components/admin/AdminAccessProvider";
import {
  FulfillmentStatusBadge,
  OrderStatusBadge,
  PaymentMethodChip,
  PaymentStatusBadge,
} from "@/components/admin/OrderStatusBadges";
import { FINANCIAL_STATUS, FULFILLMENT_STATUS } from "@/lib/orderStatus";
import { formatMoney } from "@/lib/format";
import type { OrderItem, OrderStatusUpdate } from "@/components/admin/OrderDetailDialog";

// The detail modal is only downloaded when a merchant opens an order.
const OrderDetailDialog = dynamic(() => import("@/components/admin/OrderDetailDialog"), {
  ssr: false,
});

const ORDER_TABS = [
  { id: "all", name: "Tất cả" },
  { id: "open", name: "Mới tạo" },
  { id: "confirmed", name: "Đã xác nhận" },
  { id: "completed", name: "Hoàn thành" },
  { id: "cancelled", name: "Đã hủy" },
];

const matchesOrder = (order: OrderItem, params: ListParams) =>
  (!params.status || params.status === order.status) &&
  (!params.financial_status || params.financial_status === order.financial_status) &&
  (!params.fulfillment_status || params.fulfillment_status === order.fulfillment_status);

export default function AdminOrdersPage() {
  return (
    <Suspense fallback={<p role="status" className="text-sm text-slate-500">Đang tải đơn hàng…</p>}>
      <OrderTenantScope />
    </Suspense>
  );
}

function OrderTenantScope() {
  const { tenantId, can, loading } = useAdminAccess();
  return <AdminOrdersContent key={tenantId} tenantId={tenantId} canView={can("orders.view")} accessLoading={loading} />;
}

function AdminOrdersContent({ tenantId, canView, accessLoading }: {
  tenantId: string | null;
  canView: boolean;
  accessLoading: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const rawOrderId = searchParams.get("orderId");
  const linkedId = rawOrderId && /^[1-9]\d*$/.test(rawOrderId) && Number.isSafeInteger(Number(rawOrderId))
    ? Number(rawOrderId)
    : null;
  const queryClient = useQueryClient();
  const detailKey = ["admin-order-detail", tenantId, linkedId] as const;
  const linkedOrderQuery = useQuery({
    queryKey: detailKey,
    queryFn: async ({ signal }) => {
      const response = await api.get(`/admin/orders/${linkedId}`, { signal, headers: { "X-Tenant-Id": tenantId } });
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

  // Modal Detail & Update Status State
  const [selectedOrder, setSelectedOrder] = useState<OrderItem | null>(null);
  const [isUpdating, setIsUpdating] = useState(false);

  // The API paginates orders and filters on each status axis independently.
  // Page 1 is left out of the params so the key matches the hover prefetch.
  const params: Record<string, string | number> = {};
  if (page > 1) params.page = page;
  if (activeTab !== "all") params.status = activeTab;
  if (search) params.search = search;
  if (financialFilter) params.financial_status = financialFilter;
  if (fulfillmentFilter) params.fulfillment_status = fulfillmentFilter;

  const ordersQuery = useAdminListQuery("orders", params);
  const mutateOrder = useAdminListMutation<OrderItem>("orders", true);
  const { rows: orders, isPending } = useOptimisticAdminRows<OrderItem>("orders", ordersQuery.data, params);
  const effectiveOrder = tenantId && canView
    ? (linkedId === null ? selectedOrder : linkedOrderQuery.data)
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
    enabled: canView && Boolean(tenantId) && openOrderId !== null && linkedOrderQuery.data === undefined,
    retry: false,
  });

  const detailOrder = linkedOrderQuery.data ?? detailQuery.data ?? effectiveOrder;
  const { rows: orderInDialog } = useOptimisticAdminRows<OrderItem>("orders", detailOrder ? [detailOrder] : []);
  const pageInfo = adminPageInfo(ordersQuery.data);
  const statusCounts: Record<string, number> = (unwrapMeta(ordersQuery.data).status_counts as Record<string, number>) ?? {
    all: 0,
    open: 0,
    confirmed: 0,
    completed: 0,
    cancelled: 0,
  };
  const loading = ordersQuery.isLoading;
  const hasFilters = Boolean(search || financialFilter || fulfillmentFilter);

  const removeOrderId = () => {
    if (rawOrderId === null) return;
    const params = new URLSearchParams(searchParams.toString());
    params.delete("orderId");
    router.replace(params.size ? `${pathname}?${params}` : pathname, { scroll: false });
  };

  const closeOrder = () => {
    setSelectedOrder(null);
    removeOrderId();
  };

  const linkedOrderError = rawOrderId === null || accessLoading ? null
    : linkedId === null ? "Mã đơn hàng không hợp lệ."
      : !canView || !tenantId ? "Bạn không có quyền xem đơn hàng này."
        : linkedOrderQuery.isError
          ? (linkedOrderQuery.error as { response?: { status?: number } }).response?.status === 404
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
    reference: string,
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
        queryClient.setQueryData<OrderItem>(["admin-order-detail", tenantId, orderId], saved);
      }
      toast.success(unwrapMessage(response.data) || "Đã ghi nhận sự kiện COD.");
    } catch (error: unknown) {
      toast.error(
        (error as { response?: { data?: { message?: string } } }).response?.data?.message ||
          "Không thể ghi nhận sự kiện COD",
      );
    } finally {
      setIsUpdating(false);
    }
  };

  const handleUpdateStatus = async (orderId: number, updates: OrderStatusUpdate) => {
    if (isUpdating) return;
    setIsUpdating(true);
    const preview = updateAdminRow(orderId, (order: OrderItem) => ({ ...order, ...updates }), matchesOrder);
    try {
      const response = await mutateOrder(orderId, preview, () => api.put(`/admin/orders/${orderId}/status`, updates), (result) => {
        const saved = unwrapEntity<Partial<OrderItem>>(result.data);
        return saved ? updateAdminRow(orderId, (order: OrderItem) => ({ ...order, ...saved }), matchesOrder) : undefined;
      });
      const saved = unwrapEntity<Partial<OrderItem>>(response.data);
      if (saved) {
        setSelectedOrder((order) => order?.id === orderId ? { ...order, ...saved } : order);
        queryClient.setQueryData<OrderItem>(["admin-order-detail", tenantId, orderId], (order) => (
          order ? { ...order, ...saved } : order
        ));
      }
      toast.success(unwrapMessage(response.data) || "Cập nhật đơn hàng thành công!");
    } catch (error: unknown) {
      toast.error(
        (error as { response?: { data?: { message?: string } } }).response?.data?.message ||
          "Cập nhật trạng thái thất bại",
      );
    } finally {
      setIsUpdating(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-[26px] font-semibold tracking-tight text-slate-900 flex items-center gap-2.5">
            <ShoppingBag className="h-7 w-7 text-emerald-600" />
            Quản Lý Đơn Hàng
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Theo dõi đơn hàng, thanh toán và giao hàng trên ba trạng thái độc lập.
          </p>
        </div>

        <button
          onClick={() => void ordersQuery.refetch()}
          className="flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 hover:bg-slate-50 rounded-xl text-sm font-semibold text-slate-700 transition-colors shadow-sm self-start sm:self-auto"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin text-emerald-600" : ""}`} />
          Làm mới
        </button>
      </div>

      {linkedOrderError ? (
        <div role="alert" className="admin-card flex flex-wrap items-center gap-3 p-4 text-sm text-slate-700">
          <span>{linkedOrderError}</span>
          {linkedOrderQuery.isError ? (
            <button type="button" onClick={() => void linkedOrderQuery.refetch()} className="min-h-11 rounded-lg px-2 font-semibold text-emerald-700 focus-visible:ring-2 focus-visible:ring-emerald-500">
              Thử lại
            </button>
          ) : null}
          <button type="button" onClick={closeOrder} className="min-h-11 rounded-lg px-2 font-semibold focus-visible:ring-2 focus-visible:ring-emerald-500">
            Đóng thông báo
          </button>
        </div>
      ) : rawOrderId !== null && (accessLoading || linkedOrderQuery.isPending) ? (
        <p role="status" className="text-sm text-slate-500">Đang tải chi tiết đơn hàng…</p>
      ) : null}

      {/* Tabs: order lifecycle */}
      <div className="flex border-b border-slate-200 gap-2 overflow-x-auto">
        {ORDER_TABS.map((tab) => (
          <button
            key={tab.id}
            onClick={() => {
              setActiveTab(tab.id);
              resetPage();
            }}
            className={`pb-3 px-3 text-sm font-semibold whitespace-nowrap border-b-2 transition-colors flex items-center gap-2 ${
              activeTab === tab.id
                ? "border-emerald-600 text-emerald-600"
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            <span>{tab.name}</span>
            <span
              className={`text-xs px-2 py-0.5 rounded-full font-bold ${
                activeTab === tab.id
                  ? "bg-emerald-50 text-emerald-600"
                  : "bg-slate-100 text-slate-500"
              }`}
            >
              {statusCounts[tab.id] ?? 0}
            </span>
          </button>
        ))}
      </div>

      {/* Filters: search + payment status + shipping status */}
      <div className="admin-card p-4 flex flex-col lg:flex-row lg:items-center gap-3">
        <form onSubmit={handleSearchSubmit} className="w-full lg:max-w-md relative">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Tìm theo mã đơn, người nhận, SĐT..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              resetPage();
            }}
            className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
          />
        </form>

        <div className="flex flex-col sm:flex-row gap-3 lg:ml-auto">
          <label className="flex items-center gap-2 text-xs font-semibold text-slate-500">
            Thanh toán
            <select
              value={financialFilter}
              onChange={(e) => {
                setFinancialFilter(e.target.value);
                resetPage();
              }}
              className="px-3 py-2 text-sm font-normal border border-slate-200 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
            >
              <option value="">Tất cả</option>
              {Object.entries(FINANCIAL_STATUS).map(([value, meta]) => (
                <option key={value} value={value}>
                  {meta.label}
                </option>
              ))}
            </select>
          </label>

          <label className="flex items-center gap-2 text-xs font-semibold text-slate-500">
            Giao hàng
            <select
              value={fulfillmentFilter}
              onChange={(e) => {
                setFulfillmentFilter(e.target.value);
                resetPage();
              }}
              className="px-3 py-2 text-sm font-normal border border-slate-200 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
            >
              <option value="">Tất cả</option>
              {Object.entries(FULFILLMENT_STATUS).map(([value, meta]) => (
                <option key={value} value={value}>
                  {meta.label}
                </option>
              ))}
            </select>
          </label>

          {hasFilters && (
            <button
              type="button"
              onClick={() => {
                setSearch("");
                setFinancialFilter("");
                setFulfillmentFilter("");
                resetPage();
              }}
              className="px-3 py-2 text-sm font-semibold text-slate-600 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors"
            >
              Xóa lọc
            </button>
          )}
        </div>
      </div>

      {/* Orders Table */}
      <div className="admin-card overflow-hidden">
        {loading ? (
          <div className="py-20 flex flex-col items-center justify-center gap-3">
            <RefreshCw className="h-8 w-8 animate-spin text-emerald-600" />
            <p className="text-sm font-medium text-slate-500">Đang nạp danh sách đơn hàng...</p>
          </div>
        ) : orders.length === 0 ? (
          <div className="py-16 text-center text-slate-500 space-y-2">
            <ShoppingBag className="h-10 w-10 text-slate-300 mx-auto" />
            <p className="text-sm font-semibold text-slate-700">Không có đơn hàng nào</p>
            <p className="text-xs text-slate-400">
              {hasFilters
                ? "Thử bỏ bớt bộ lọc để xem thêm đơn."
                : "Đơn hàng mới tạo từ Storefront sẽ xuất hiện tại đây."}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-100 text-slate-500 text-xs font-bold uppercase tracking-wider">
                <tr>
                  <th className="py-3.5 px-6">Mã đơn</th>
                  <th className="py-3.5 px-6">Khách hàng</th>
                  <th className="py-3.5 px-6">Thanh toán</th>
                  <th className="py-3.5 px-6">Giao hàng</th>
                  <th className="py-3.5 px-6">Trạng thái đơn</th>
                  <th className="py-3.5 px-6">Tổng tiền</th>
                  <th className="py-3.5 px-6 text-right">Chi tiết</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {orders.map((order) => (
                  <tr key={order.id} aria-busy={isPending(order.id)} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-4 px-6">
                      <div className="font-bold text-slate-900">{order.order_number}</div>
                      <div className="text-[11px] text-slate-400">
                        {new Date(order.created_at).toLocaleString("vi-VN")}
                      </div>
                    </td>
                    <td className="py-4 px-6">
                      <div className="font-semibold text-slate-800 text-xs">
                        {order.customer_name}
                      </div>
                      <div className="text-slate-500 text-xs">{order.customer_phone}</div>
                    </td>
                    <td className="py-4 px-6">
                      <div className="flex flex-col items-start gap-1">
                        <PaymentStatusBadge status={order.financial_status} />
                        <PaymentMethodChip method={order.payment_method} />
                      </div>
                    </td>
                    <td className="py-4 px-6">
                      <FulfillmentStatusBadge status={order.fulfillment_status} />
                    </td>
                    <td className="py-4 px-6">
                      <OrderStatusBadge status={order.status} />
                    </td>
                    <td className="py-4 px-6 font-bold text-slate-900">
                      {formatMoney(order.grand_total)}
                    </td>
                    <td className="py-4 px-6 text-right">
                      <button
                        onClick={() => { setSelectedOrder(order); removeOrderId(); }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-emerald-50 hover:text-emerald-600 text-slate-700 text-xs font-semibold rounded-lg transition-colors"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        Xem &amp; Xử lý
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {pageInfo && (
          <TablePagination
            page={pageInfo.page}
            lastPage={pageInfo.lastPage}
            total={pageInfo.total}
            perPage={pageInfo.perPage}
            itemLabel="đơn hàng"
            busy={ordersQuery.isFetching}
            onPageChange={setPage}
          />
        )}
      </div>

      {orderInDialog[0] && (
        <OrderDetailDialog
          order={orderInDialog[0]}
          isUpdating={isUpdating}
          onClose={closeOrder}
          onUpdateStatus={handleUpdateStatus}
          onCodCollect={(orderId, reference, amountDong) => handleCodEvent(orderId, "collection", reference, amountDong)}
          onCodRemit={(orderId, reference, amountDong) => handleCodEvent(orderId, "remittance", reference, amountDong)}
        />
      )}
    </div>
  );
}
