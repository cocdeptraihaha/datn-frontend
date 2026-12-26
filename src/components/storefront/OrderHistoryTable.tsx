import type { ReactNode } from "react";

import { formatDate, formatMoney } from "@/lib/format";
import OrderProductThumbnail from "@/components/OrderProductThumbnail";
import { orderVariantLabel } from "@/lib/order-display";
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
  onOpenOrder?: (order: CustomerHistoryOrder) => void;
}

export function OrderHistoryTable({ orders, renderAction, onOpenOrder }: OrderHistoryTableProps) {
  return (
    <div role="list" aria-label="Lịch sử đơn hàng" className="space-y-3">
      {orders.map((order) => {
        const items = order.items ?? [];
        const first = items[0];
        const variant = orderVariantLabel(first);
        const remainingCount = Math.max(items.length - 1, 0);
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
            <div className="space-y-3 p-4">
              <div className="flex min-w-0 items-start gap-3">
                {first ? <OrderProductThumbnail imageUrl={first.image_url} name={first.product_name} storefront className="h-16 w-16" /> : null}
                <div className="min-w-0 flex-1">
                  {first ? <>
                    <p className="break-words text-sm font-semibold text-tenant-foreground">{first.product_name}</p>
                    {variant ? <p className="break-words text-xs text-tenant-foreground/70">{variant}</p> : null}
                    {remainingCount > 0 ? <p className="text-xs font-medium text-tenant-foreground/70">{`và ${remainingCount} sản phẩm khác`}</p> : null}
                    <div className="mt-1 flex flex-wrap gap-x-2 gap-y-0.5 text-xs text-tenant-foreground/80">
                      {first.price !== undefined && first.price !== null ? <span className="tabular-nums">{`Đơn giá ${formatMoney(first.price)}`}</span> : null}
                      <span className="font-medium tabular-nums">{`SL ${first.quantity}`}</span>
                    </div>
                  </> : <p className="text-xs text-tenant-foreground/70">Chưa có chi tiết sản phẩm</p>}
                </div>
              </div>
              <div className="flex min-w-0 flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs text-tenant-foreground">
                    {onOpenOrder ? (
                      <button
                        type="button"
                        onClick={() => onOpenOrder(order)}
                        className="break-all rounded-sm text-left font-mono font-semibold text-tenant-foreground underline underline-offset-2 hover:text-tenant-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary"
                        aria-label={`Xem chi tiết đơn ${order.order_number}`}
                      >
                        {order.order_number}
                      </button>
                    ) : <span className="break-all font-mono font-semibold text-tenant-foreground">{order.order_number}</span>}
                  </div>
                  <p className="mt-0.5 text-xs text-tenant-foreground/70">{formatDate(order.created_at ?? "")}</p>
                </div>
                <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                  <StatusBadge meta={orderStatus} scope="Đơn hàng" />
                  <StatusBadge meta={fulfillment} scope="Giao hàng" />
                  <StatusBadge meta={financial} scope="Thanh toán" />
                </div>
              </div>
            </div>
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