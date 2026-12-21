import type { ReactNode } from "react";

import { formatDate, formatMoney } from "@/lib/format";
import type { CustomerHistoryOrder } from "@/features/customer-orders/queries";

import {
  FINANCIAL_STATUS,
  FULFILLMENT_STATUS,
  ORDER_STATUS,
  statusMeta,
  type StatusMeta,
  type StatusTone,
} from "@/lib/orderStatus";

const FALLBACK_STATUS: StatusMeta = { label: "Chưa có thông tin", tone: "slate" };

const TONE_CLASS: Record<StatusTone, string> = {
  blue: "border-blue-200 bg-blue-50 text-blue-700",
  amber: "border-amber-200 bg-amber-50 text-amber-800",
  emerald: "border-emerald-200 bg-emerald-50 text-emerald-700",
  rose: "border-rose-200 bg-rose-50 text-rose-700",
  violet: "border-violet-200 bg-violet-50 text-violet-700",
  slate: "border-tenant-foreground/10 bg-tenant-background text-tenant-foreground/80",
};

function orderBadgeMeta(map: Record<string, StatusMeta>, value?: string | null): StatusMeta {
  return value ? statusMeta(map, value) : FALLBACK_STATUS;
}
function StatusBadge({ meta, scope }: { meta: StatusMeta; scope: string }) {
  return (
    <span
      title={`${scope}: ${meta.label}`}
      aria-label={`${scope}: ${meta.label}`}
      className={`inline-flex max-w-full items-center rounded-full border px-2 py-0.5 text-xs font-medium leading-5 ${TONE_CLASS[meta.tone]}`}
    >
      {meta.label}
    </span>
  );
}

interface OrderHistoryTableProps {
  orders: CustomerHistoryOrder[];
  renderAction: (order: CustomerHistoryOrder) => ReactNode;
}

export function OrderHistoryTable({ orders, renderAction }: OrderHistoryTableProps) {
  return (
    <div role="list" aria-label="Lịch sử đơn hàng" className="space-y-3">
      {orders.map((order) => {
        const items = order.items ?? [];
        const visibleItems = items.slice(0, 2);
        const remainingCount = Math.max(items.length - visibleItems.length, 0);
        const totalQuantity = items.reduce(
          (sum, item) => sum + (Number(item.quantity) || 0),
          0,
        );
        const orderStatus = orderBadgeMeta(ORDER_STATUS, order.status);
        const fulfillment = orderBadgeMeta(FULFILLMENT_STATUS, order.fulfillment_status);
        const financial = orderBadgeMeta(FINANCIAL_STATUS, order.financial_status);

        return (
          <article
            key={order.id}
            role="listitem"
            className="min-w-0 overflow-hidden rounded-xl border border-tenant-foreground/10 bg-tenant-surface shadow-sm"
          >
            <div className="flex min-w-0 flex-wrap items-start justify-between gap-2 p-4">
              <div className="min-w-0">
                <p className="break-all font-mono text-sm font-semibold text-tenant-foreground">
                  {order.order_number}
                </p>
                <p className="mt-0.5 text-xs text-tenant-foreground/70">
                  {formatDate(order.created_at ?? "")}
                </p>
              </div>
              <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                <StatusBadge meta={orderStatus} scope="Đơn hàng" />
                <StatusBadge meta={fulfillment} scope="Giao hàng" />
                <StatusBadge meta={financial} scope="Thanh toán" />
              </div>
            </div>
            {visibleItems.length > 0 ? (
              <div className="border-t border-tenant-foreground/10 bg-tenant-background px-4 py-3">
                <ul className="divide-y divide-tenant-foreground/10">
                  {visibleItems.map((item) => (
                    <li
                      key={String(item.id)}
                      className="flex min-w-0 items-start justify-between gap-3 py-2 first:pt-0 last:pb-0"
                    >
                      <div className="min-w-0">
                        <p className="break-words text-sm font-medium text-tenant-foreground">
                          {item.product_name}
                        </p>
                        {item.variant_title ? (
                          <p className="break-words text-xs text-tenant-foreground/70">
                            {item.variant_title}
                          </p>
                        ) : null}
                      </div>
                      <div className="shrink-0 text-right text-xs text-tenant-foreground/80">
                        {item.price !== undefined && item.price !== null ? (
                          <p className="whitespace-nowrap tabular-nums">
                            {`Đơn giá ${formatMoney(item.price)}`}
                          </p>
                        ) : null}
                        <p className="mt-0.5 whitespace-nowrap font-medium tabular-nums text-tenant-foreground">
                          {`SL ${item.quantity}`}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
                {remainingCount > 0 ? (
                  <p className="mt-2 text-xs font-medium text-tenant-foreground/70">
                    {`+${remainingCount} sản phẩm khác`}
                  </p>
                ) : null}
              </div>
            ) : (
              <div className="border-t border-tenant-foreground/10 bg-tenant-background px-4 py-3 text-xs text-tenant-foreground/70">
                Chưa có chi tiết sản phẩm
              </div>
            )}
            <div className="flex min-w-0 flex-wrap items-center justify-between gap-3 border-t border-tenant-foreground/10 p-4">
              <div className="min-w-0">
                <p className="text-xs text-tenant-foreground/70">{`${totalQuantity} sản phẩm`}</p>
                <p className="break-words text-base font-semibold tabular-nums text-tenant-foreground">
                  {formatMoney(order.grand_total)}
                </p>
              </div>
              <div className="w-full min-w-0 sm:w-auto">{renderAction(order)}</div>
            </div>
          </article>
        );
      })}
    </div>
  );
}