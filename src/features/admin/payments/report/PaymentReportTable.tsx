"use client";

import OrderNumberLink from "@/components/admin/OrderNumberLink";
import { Download } from "lucide-react";
import { EmptyState, SectionCard } from "@/components/admin/AdminUI";
import { formatVnDateTime } from "@/lib/date-utils";
import { formatMoney } from "@/lib/format";
import {
  CATEGORY_LABEL,
  METHOD_LABEL,
  SOURCE_LABEL,
  STATUS_LABEL,
  categoryTone,
} from "./payment-report-utils";
import type { PaymentReportRow } from "./types";

type PaymentReportTableProps = {
  rows: PaymentReportRow[];
  hasFilters: boolean;
};

export default function PaymentReportTable({
  rows,
  hasFilters,
}: PaymentReportTableProps) {
  return (
    <SectionCard
      title="Chi tiết giao dịch"
      description={`${rows.length.toLocaleString("vi-VN")} dòng theo bộ lọc hiện tại`}
    >
      {rows.length === 0 ? (
        <EmptyState
          icon={Download}
          title="Không có giao dịch"
          description={
            hasFilters
              ? "Không có giao dịch khớp bộ lọc hiện tại."
              : "Chưa có giao dịch thanh toán nào."
          }
        />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[var(--app-border)] bg-[var(--app-muted)] text-[11px] uppercase tracking-wide text-[var(--app-muted-foreground)]">
              <tr>
                <th className="px-5 py-3 font-semibold">Nhóm</th>
                <th className="px-5 py-3 font-semibold">Nguồn</th>
                <th className="px-5 py-3 font-semibold">Đơn</th>
                <th className="px-5 py-3 font-semibold">Phương thức</th>
                <th className="px-5 py-3 font-semibold">Trạng thái đơn</th>
                <th className="px-5 py-3 text-right font-semibold">Số tiền</th>
                <th className="px-5 py-3 font-semibold">Mã tham chiếu</th>
                <th className="px-5 py-3 text-right font-semibold">Thời điểm</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--app-border)]">
              {rows.map((row, index) => (
                <tr
                  key={`${row.category}-${row.order_id}-${row.reference ?? index}`}
                  className="hover:bg-[var(--app-muted)]"
                >
                  <td className="px-5 py-3">
                    <span
                      className={`inline-flex rounded-md px-2 py-0.5 text-[11px] font-semibold ${categoryTone(row)}`}
                    >
                      {CATEGORY_LABEL[row.category] ?? row.category}
                    </span>
                  </td>
                  <td className="px-5 py-3 text-[var(--app-muted-foreground)]">
                    {SOURCE_LABEL[row.source] ?? row.source}
                  </td>
                  <td className="px-5 py-3 font-medium text-[var(--app-card-foreground)]">
                    <OrderNumberLink orderId={row.order_id} orderNumber={row.order_number} />
                  </td>
                  <td className="px-5 py-3 text-[var(--app-muted-foreground)]">
                    {METHOD_LABEL[row.payment_method] ?? row.payment_method}
                  </td>
                  <td className="px-5 py-3 text-[var(--app-muted-foreground)]">
                    {STATUS_LABEL[row.financial_status] ?? row.financial_status}
                  </td>
                  <td className="px-5 py-3 text-right tabular-nums font-semibold text-[var(--app-card-foreground)]">
                    {formatMoney(row.amount_dong)}
                  </td>
                  <td className="px-5 py-3 font-mono text-xs text-[var(--app-muted-foreground)]">
                    {row.reference ?? "—"}
                  </td>
                  <td className="px-5 py-3 text-right text-xs text-[var(--app-muted-foreground)]">
                    {formatVnDateTime(row.occurred_at)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </SectionCard>
  );
}
