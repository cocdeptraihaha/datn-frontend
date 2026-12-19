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

const CELL_CLASS = "block min-w-0 align-top lg:table-cell lg:px-2 lg:py-3 xl:px-3";
const LABEL_CLASS =
  "mb-1 block text-[11px] font-semibold uppercase tracking-wide text-tenant-foreground/70 lg:hidden";

function StatusBadge({ meta }: { meta: StatusMeta }) {
  return (
    <span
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
    <div className="w-full overflow-hidden rounded-xl border border-tenant-foreground/10 bg-tenant-surface">
      <table
        role="table"
        aria-label="Lịch sử đơn hàng"
        className="block w-full border-collapse text-sm text-tenant-foreground/80 lg:table lg:table-fixed"
      >
        <thead
          role="rowgroup"
          className="hidden border-b border-tenant-foreground/10 bg-tenant-background lg:table-header-group"
        >
          <tr role="row">
            <th
              role="columnheader"
              scope="col"
              className="w-[27%] px-2 py-3 text-left text-xs xl:px-3 font-semibold uppercase tracking-wide text-tenant-foreground/70"
            >
              Mã đơn
            </th>
            <th
              role="columnheader"
              scope="col"
              className="w-[14%] px-2 py-3 text-left text-xs xl:px-3 font-semibold uppercase tracking-wide text-tenant-foreground/70"
            >
              Đơn hàng
            </th>
            <th
              role="columnheader"
              scope="col"
              className="w-[14%] px-2 py-3 text-left text-xs xl:px-3 font-semibold uppercase tracking-wide text-tenant-foreground/70"
            >
              Giao hàng
            </th>
            <th
              role="columnheader"
              scope="col"
              className="w-[16%] px-2 py-3 text-left text-xs xl:px-3 font-semibold uppercase tracking-wide text-tenant-foreground/70"
            >
              Thanh toán
            </th>
            <th
              role="columnheader"
              scope="col"
              className="w-[16%] px-2 py-3 text-left text-xs xl:px-3 font-semibold uppercase tracking-wide text-tenant-foreground/70"
            >
              Tổng tiền
            </th>
            <th
              role="columnheader"
              scope="col"
              className="w-[13%] px-2 py-3 text-left text-xs xl:px-3 font-semibold uppercase tracking-wide text-tenant-foreground/70"
            >
              Chi tiết
            </th>
          </tr>
        </thead>
        <tbody role="rowgroup" className="block lg:table-row-group">
          {orders.map((order) => {
            const quantity = order.items?.length ?? 0;
            const orderStatus = orderBadgeMeta(ORDER_STATUS, order.status);
            const fulfillment = orderBadgeMeta(FULFILLMENT_STATUS, order.fulfillment_status);
            const financial = orderBadgeMeta(FINANCIAL_STATUS, order.financial_status);

            return (
              <tr
                key={order.id}
                role="row"
                className="grid grid-cols-2 items-start gap-x-4 gap-y-3 border-t border-tenant-foreground/10 px-4 py-4 first:border-t-0 lg:table-row lg:px-0 lg:py-0"
              >
                <td role="cell" className={`col-span-2 ${CELL_CLASS}`}>
                  <span className={LABEL_CLASS}>Mã đơn</span>
                  <div className="flex min-w-0 flex-col gap-0.5">
                    <span className="break-all font-mono text-sm font-semibold text-tenant-foreground">
                      {order.order_number}
                    </span>
                    <span className="text-xs text-tenant-foreground/70">
                      {formatDate(order.created_at ?? "")} · {quantity} sản phẩm
                    </span>
                  </div>
                </td>
                <td role="cell" className={CELL_CLASS}>
                  <span className={LABEL_CLASS}>Đơn hàng</span>
                  <StatusBadge meta={orderStatus} />
                </td>
                <td role="cell" className={CELL_CLASS}>
                  <span className={LABEL_CLASS}>Giao hàng</span>
                  <StatusBadge meta={fulfillment} />
                </td>
                <td role="cell" className={CELL_CLASS}>
                  <span className={LABEL_CLASS}>Thanh toán</span>
                  <StatusBadge meta={financial} />
                </td>
                <td role="cell" className={CELL_CLASS}>
                  <span className={LABEL_CLASS}>Tổng tiền</span>
                  <span className="break-words font-semibold tabular-nums text-tenant-foreground">
                    {formatMoney(order.grand_total)}
                  </span>
                </td>
                <td role="cell" className={`col-span-2 ${CELL_CLASS}`}>
                  <span className={LABEL_CLASS}>Chi tiết</span>
                  <div className="flex min-w-0 flex-wrap items-center">{renderAction(order)}</div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
