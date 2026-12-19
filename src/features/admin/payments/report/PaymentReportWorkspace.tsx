"use client";

import { Download, RefreshCw } from "lucide-react";
import { PageHeader } from "@/components/admin/AdminUI";
import { errorMessage } from "./payment-report-utils";
import { usePaymentReportFilters } from "./usePaymentReportFilters";
import { usePaymentReport } from "./usePaymentReport";
import PaymentReportFiltersSection from "./PaymentReportFiltersSection";
import PaymentReportSummaryCards from "./PaymentReportSummaryCards";
import PaymentReportTable from "./PaymentReportTable";

export default function PaymentReportWorkspace({
  tenantId,
}: {
  tenantId: string;
}) {
  const filters = usePaymentReportFilters();
  const reportState = usePaymentReport(tenantId, filters.params);
  const { query, exportMutation, exportError, report, summary, rows } =
    reportState;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Báo cáo thanh toán"
        description="Tách riêng tiền thực, sandbox, hoàn tiền và COD chờ về. Sandbox không bao giờ cộng vào tiền thực nhận."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void query.refetch()}
              className="flex items-center gap-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-card)] px-4 py-2 text-sm font-semibold text-[var(--app-card-foreground)] shadow-sm transition-colors hover:bg-[var(--app-muted)]"
            >
              <RefreshCw
                className={`h-4 w-4 ${query.isFetching ? "animate-spin text-[var(--app-accent-foreground)]" : ""}`}
                aria-hidden="true"
              />
              Làm mới
            </button>
            <button
              type="button"
              onClick={() => exportMutation.mutate()}
              disabled={exportMutation.isPending}
              className="flex items-center gap-2 rounded-xl bg-[var(--app-primary)] px-4 py-2 text-sm font-semibold text-[var(--app-primary-foreground)] hover:bg-[var(--app-primary-hover)] disabled:opacity-50"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              {exportMutation.isPending ? "Đang xuất CSV…" : "Xuất CSV"}
            </button>
          </div>
        }
      />

      <PaymentReportFiltersSection
        filters={filters}
        exportError={exportError}
      />

      {query.isLoading ? (
        <p role="status" className="text-sm text-[var(--app-muted-foreground)]">
          Đang tải báo cáo…
        </p>
      ) : query.isError ? (
        <div
          role="alert"
          className="rounded-xl border border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] px-4 py-3 text-sm text-[var(--app-danger)]"
        >
          <p className="font-semibold">Không tải được báo cáo thanh toán.</p>
          <p className="mt-1">
            {errorMessage(
              query.error,
              "Lỗi kết nối hoặc bạn không có quyền xem báo cáo này.",
            )}
          </p>
          <button
            type="button"
            onClick={() => void query.refetch()}
            className="mt-2 rounded-lg border border-[var(--app-danger-border)] bg-[var(--app-card)] px-3 py-1.5 text-xs font-semibold text-[var(--app-danger)]"
          >
            Thử lại
          </button>
        </div>
      ) : !report || !summary ? (
        <p className="text-sm text-[var(--app-muted-foreground)]">
          Không có dữ liệu báo cáo.
        </p>
      ) : (
        <>
          <PaymentReportSummaryCards summary={summary} />
          <PaymentReportTable rows={rows} hasFilters={filters.hasFilters} />
        </>
      )}
    </div>
  );
}
