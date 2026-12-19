"use client";

import { Eye, RefreshCw, ShoppingBag } from "lucide-react";
import type { AdminPageInfo } from "@/lib/query-results";
import { TablePagination } from "@/components/admin/TablePagination";
import type { OrderItem } from "@/components/admin/OrderDetailDialog";
import {
  FulfillmentStatusBadge,
  OrderStatusBadge,
  PaymentMethodChip,
  PaymentStatusBadge,
} from "@/components/admin/OrderStatusBadges";
import { formatMoney } from "@/lib/format";

export default function OrderListTable({
  loading,
  orders,
  isPending,
  hasFilters,
  pageInfo,
  isFetching,
  onPageChange,
  onOpenOrder,
}: {
  loading: boolean;
  orders: OrderItem[];
  isPending: (id: number) => boolean;
  hasFilters: boolean;
  pageInfo: AdminPageInfo | null;
  isFetching: boolean;
  onPageChange: (page: number) => void;
  onOpenOrder: (order: OrderItem) => void;
}) {
  return (
    <div className="admin-card overflow-hidden">
      {loading ? (
        <div className="py-20 flex flex-col items-center justify-center gap-3">
          <RefreshCw className="h-8 w-8 animate-spin text-[var(--app-accent-foreground)]" />
          <p className="text-sm font-medium text-[var(--app-muted-foreground)]">
            Đang nạp danh sách đơn hàng...
          </p>
        </div>
      ) : orders.length === 0 ? (
        <div className="py-16 text-center text-[var(--app-muted-foreground)] space-y-2">
          <ShoppingBag className="h-10 w-10 text-[var(--app-muted-foreground)] mx-auto" />
          <p className="text-sm font-semibold text-[var(--app-card-foreground)]">
            Không có đơn hàng nào
          </p>
          <p className="text-xs text-[var(--app-muted-foreground)]">
            {hasFilters
              ? "Thử bỏ bớt bộ lọc để xem thêm đơn."
              : "Đơn hàng mới tạo từ Storefront sẽ xuất hiện tại đây."}
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-[var(--app-muted)] border-b border-[var(--app-border)] text-[var(--app-muted-foreground)] text-xs font-bold uppercase tracking-wider">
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
            <tbody className="divide-y divide-[var(--app-border)]">
              {orders.map((order) => (
                <tr
                  key={order.id}
                  aria-busy={isPending(order.id)}
                  className="hover:bg-[var(--app-muted)] transition-colors"
                >
                  <td className="py-4 px-6">
                    <div className="font-bold text-[var(--app-card-foreground)]">
                      {order.order_number}
                    </div>
                    <div className="text-[11px] text-[var(--app-muted-foreground)]">
                      {new Date(order.created_at).toLocaleString("vi-VN")}
                    </div>
                  </td>
                  <td className="py-4 px-6">
                    <div className="font-semibold text-[var(--app-card-foreground)] text-xs">
                      {order.customer_name}
                    </div>
                    <div className="text-[var(--app-muted-foreground)] text-xs">
                      {order.customer_phone}
                    </div>
                  </td>
                  <td className="py-4 px-6">
                    <div className="flex flex-col items-start gap-1">
                      <PaymentStatusBadge status={order.financial_status} />
                      <PaymentMethodChip method={order.payment_method} />
                    </div>
                  </td>
                  <td className="py-4 px-6">
                    <FulfillmentStatusBadge
                      status={order.fulfillment_status}
                    />
                  </td>
                  <td className="py-4 px-6">
                    <OrderStatusBadge status={order.status} />
                  </td>
                  <td className="py-4 px-6 font-bold text-[var(--app-card-foreground)]">
                    {formatMoney(order.grand_total)}
                  </td>
                  <td className="py-4 px-6 text-right">
                    <button
                      onClick={() => onOpenOrder(order)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[var(--app-muted)] hover:bg-[var(--app-accent)] hover:text-[var(--app-accent-foreground)] text-[var(--app-card-foreground)] text-xs font-semibold rounded-lg transition-colors"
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
          busy={isFetching}
          onPageChange={onPageChange}
        />
      )}
    </div>
  );
}
