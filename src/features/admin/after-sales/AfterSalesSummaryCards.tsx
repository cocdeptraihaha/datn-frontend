"use client";

import { SectionCard } from "@/components/admin/AdminUI";
import { formatMoney } from "@/lib/format";
import type { AfterSalesReportSummary } from "./types";

export default function AfterSalesSummaryCards({
  summary,
}: {
  summary: AfterSalesReportSummary;
}) {
  const safe = (value: number | string | null | undefined) =>
    Number(value ?? 0) || 0;
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <SectionCard
        title="Tổng tiền hoàn"
        description={`${safe(summary.refund_count).toLocaleString("vi-VN")} lần hoàn tiền đã xác nhận`}
      >
        <p className="text-2xl font-semibold tabular-nums text-[var(--app-danger)]">
          {formatMoney(safe(summary.refund_total_dong))}
        </p>
        <p className="mt-1 text-xs text-[var(--app-muted-foreground)]">
          Không gồm giao dịch sandbox.
        </p>
      </SectionCard>
      <SectionCard
        title="Hoàn tiền sandbox"
        description="Tách khỏi tổng tiền hoàn thực"
      >
        <p className="text-2xl font-semibold tabular-nums text-[var(--app-card-foreground)]">
          {formatMoney(safe(summary.sandbox_refund_total_dong))}
        </p>
        <p className="mt-1 text-xs text-[var(--app-muted-foreground)]">
          Không tính vào doanh thu thực nhận.
        </p>
      </SectionCard>
      <SectionCard
        title="Số lượng đổi hàng"
        description={`${safe(summary.exchange_count).toLocaleString("vi-VN")} yêu cầu đổi hàng hoàn tất`}
      >
        <p className="text-2xl font-semibold tabular-nums text-[var(--app-card-foreground)]">
          {safe(summary.exchange_quantity).toLocaleString("vi-VN")}
        </p>
        <p className="mt-1 text-xs text-[var(--app-muted-foreground)]">
          Tổng số sản phẩm đổi.
        </p>
      </SectionCard>
      <SectionCard
        title="Số lượng trả hàng"
        description={`${safe(summary.return_count).toLocaleString("vi-VN")} yêu cầu trả hàng hoàn tất`}
      >
        <p className="text-2xl font-semibold tabular-nums text-[var(--app-card-foreground)]">
          {safe(summary.return_quantity).toLocaleString("vi-VN")}
        </p>
        <p className="mt-1 text-xs text-[var(--app-muted-foreground)]">
          Tổng số sản phẩm thực nhận trả về.
        </p>
      </SectionCard>
    </div>
  );
}
