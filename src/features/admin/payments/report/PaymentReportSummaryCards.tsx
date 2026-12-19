"use client";

import { SectionCard } from "@/components/admin/AdminUI";
import { formatMoney } from "@/lib/format";
import type { PaymentReportSummary } from "./types";

export default function PaymentReportSummaryCards({
  summary,
}: {
  summary: PaymentReportSummary;
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <SectionCard
        title="Tiền thực nhận"
        description={`${summary.counts.real_receipt} giao dịch`}
      >
        <p className="text-2xl font-semibold tabular-nums text-[var(--app-card-foreground)]">
          {formatMoney(summary.real_receipt_dong)}
        </p>
        <p className="mt-1 text-xs text-[var(--app-muted-foreground)]">
          Ngân hàng: {formatMoney(summary.bank_received_dong)} · COD đã nộp:{" "}
          {formatMoney(summary.cod_remitted_dong)}
        </p>
      </SectionCard>
      <SectionCard
        title="COD chờ về"
        description={`${summary.counts.awaiting_cod} giao dịch đã thu chưa nộp`}
      >
        <p className="text-2xl font-semibold tabular-nums text-[var(--app-warning)]">
          {formatMoney(summary.awaiting_cod_dong)}
        </p>
        <p className="mt-1 text-xs text-[var(--app-muted-foreground)]">
          Chưa tính vào tiền thực nhận.
        </p>
      </SectionCard>
      <SectionCard
        title="Đã hoàn tiền"
        description={`${summary.counts.refunded} giao dịch hoàn thực`}
      >
        <p className="text-2xl font-semibold tabular-nums text-[var(--app-danger)]">
          {formatMoney(summary.refunded_dong)}
        </p>
        <p className="mt-1 text-xs text-[var(--app-muted-foreground)]">
          Tách khỏi tiền thực nhận.
        </p>
      </SectionCard>
      <SectionCard
        title="Sandbox (không tính tiền thực)"
        description={`${summary.counts.sandbox_received} nhận · ${summary.counts.sandbox_refunded} hoàn`}
      >
        <p className="text-2xl font-semibold tabular-nums text-[var(--app-card-foreground)]">
          {formatMoney(summary.sandbox_received_dong)}
        </p>
        <p className="mt-1 text-xs text-[var(--app-muted-foreground)]">
          Hoàn sandbox: {formatMoney(summary.sandbox_refunded_dong)} · Không cộng
          vào tiền thực.
        </p>
      </SectionCard>
    </div>
  );
}
