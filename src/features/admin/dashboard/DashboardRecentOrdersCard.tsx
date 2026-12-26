"use client";

import Link from "next/link";
import { ArrowRight, ShoppingBag } from "lucide-react";
import { AdminCard, EmptyState, StatusPill } from "@/components/admin/AdminUI";
import { formatDate, formatMoney, type RecentOrder } from "./dashboard-format";

export default function DashboardRecentOrdersCard({
  recentOrders,
  canViewOrders,
}: {
  recentOrders: RecentOrder[];
  canViewOrders: boolean;
}) {
  return (
    <AdminCard className="min-w-0 xl:col-span-2">
      <div className="flex items-start justify-between gap-3 border-b border-[var(--app-border)] px-5 py-4">
        <div>
          <h2 className="text-sm font-semibold text-[var(--app-card-foreground)]">
            Đơn hàng gần đây
          </h2>
          <p className="mt-0.5 text-xs text-[var(--app-muted-foreground)]">
            5 đơn mới nhất toàn cửa hàng, không phụ thuộc kỳ báo cáo
          </p>
        </div>
        {canViewOrders && <Link
          href="/admin/orders"
          className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--app-accent-foreground)] hover:text-[var(--app-accent-foreground)]"
        >
          Xem tất cả
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>}
      </div>

      {recentOrders.length === 0 ? (
        <EmptyState
          icon={ShoppingBag}
          title="Chưa có đơn hàng"
          description="Đơn hàng đầu tiên sẽ xuất hiện ở đây khi khách đặt mua."
        />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-[11px] uppercase tracking-wide text-[var(--app-muted-foreground)]">
              <tr className="border-b border-[var(--app-border)]">
                <th className="px-5 py-3 font-medium">Mã đơn</th>
                <th className="px-5 py-3 font-medium">Khách hàng</th>
                <th className="px-5 py-3 font-medium">Thanh toán</th>
                <th className="px-5 py-3 font-medium">Trạng thái</th>
                <th className="px-5 py-3 text-right font-medium">Giá trị đơn</th>
                <th className="px-5 py-3 text-right font-medium">Ngày</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--app-border)]">
              {recentOrders.map((order) => (
                <tr
                  key={order.id}
                  className="transition-colors hover:bg-[var(--app-muted)]"
                >
                  <td className="px-5 py-3 font-medium text-[var(--app-card-foreground)]">
                    {canViewOrders ? <Link
                      href={`/admin/orders/${order.id}`}
                      className="hover:text-[var(--app-accent-foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]"
                    >
                      {order.order_number}
                    </Link> : order.order_number}
                  </td>
                  <td className="px-5 py-3 text-[var(--app-muted-foreground)]">
                    {order.customer_name}
                  </td>
                  <td className="px-5 py-3">
                    <span className="rounded-md bg-[var(--app-muted)] px-1.5 py-0.5 text-[10px] font-semibold uppercase text-[var(--app-muted-foreground)]">
                      {order.payment_method}
                    </span>
                  </td>
                  <td className="px-5 py-3">
                    <StatusPill status={order.status} />
                  </td>
                  <td className="px-5 py-3 text-right font-semibold text-[var(--app-card-foreground)]">
                    {formatMoney(order.grand_total)}
                  </td>
                  <td className="px-5 py-3 text-right text-xs whitespace-nowrap text-[var(--app-muted-foreground)]">
                    {formatDate(order.created_at)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </AdminCard>
  );
}
