"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { ArrowLeft, RefreshCw } from "lucide-react";
import { PageHeader, SectionCard } from "@/components/admin/AdminUI";
import { getApiErrorMessage } from "@/components/admin/paymentOperations";
import { DatePicker } from "@/components/ui/date-picker";
import { DateRangePresets } from "@/components/ui/date-range-presets";
import { useDateRangeFilter } from "@/hooks/use-date-range-filter";
import { fetchAfterSalesReport } from "./api";
import AfterSalesSummaryCards from "./AfterSalesSummaryCards";

export default function AfterSalesReportWorkspace({
  tenantId,
}: {
  tenantId: string;
}) {
  const { from, to, setFrom, setTo, setRange, resetRange } =
    useDateRangeFilter();
  const params: Record<string, string> = {};
  if (from) params.from = from;
  if (to) params.to = to;

  const query = useQuery({
    queryKey: ["admin", "after-sales-report", tenantId, params],
    queryFn: async ({ signal }) =>
      fetchAfterSalesReport(tenantId, params, signal),
    retry: false,
  });

  const report = query.data ?? null;
  const hasFilters = Boolean(from || to);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <PageHeader
          title="Báo cáo đổi trả / hoàn tiền"
          description="Tổng tiền hoàn đã xác nhận, số lượng đổi hàng và số lượng trả hàng theo khoảng ngày."
        />
        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <Link
            href="/admin/after-sales"
            className="flex min-h-10 items-center gap-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-card)] px-4 py-2 text-sm font-semibold text-[var(--app-card-foreground)] shadow-sm transition-colors hover:bg-[var(--app-muted)]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Danh sách yêu cầu
          </Link>
          <button
            type="button"
            onClick={() => void query.refetch()}
            disabled={query.isFetching}
            className="flex min-h-10 items-center gap-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-card)] px-4 py-2 text-sm font-semibold text-[var(--app-card-foreground)] shadow-sm transition-colors hover:bg-[var(--app-muted)] disabled:opacity-50"
          >
            <RefreshCw
              className={`h-4 w-4 ${
                query.isFetching
                  ? "animate-spin text-[var(--app-accent-foreground)]"
                  : ""
              }`}
              aria-hidden="true"
            />
            Làm mới
          </button>
        </div>
      </div>

      <SectionCard
        title="Khoảng thời gian"
        description="Lọc theo ngày Việt Nam; bỏ trống để tính toàn bộ thời gian."
      >
        <div className="grid gap-3 sm:grid-cols-2 lg:max-w-xl">
          <div>
            <label
              htmlFor="after-sales-report-from"
              className="block text-xs font-semibold text-[var(--app-card-foreground)]"
            >
              Từ ngày
            </label>
            <DatePicker
              id="after-sales-report-from"
              mode="date"
              value={from}
              onChange={setFrom}
              errorId="after-sales-report-from-error"
              className="mt-1"
            />
          </div>
          <div>
            <label
              htmlFor="after-sales-report-to"
              className="block text-xs font-semibold text-[var(--app-card-foreground)]"
            >
              Đến ngày
            </label>
            <DatePicker
              id="after-sales-report-to"
              mode="date"
              value={to}
              onChange={setTo}
              errorId="after-sales-report-to-error"
              className="mt-1"
            />
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <DateRangePresets onSelect={setRange} />
          {hasFilters ? (
            <button
              type="button"
              onClick={resetRange}
              className="rounded-lg border border-[var(--app-border)] px-3 py-1.5 text-xs font-semibold text-[var(--app-card-foreground)] hover:bg-[var(--app-muted)]"
            >
              Xóa lọc
            </button>
          ) : null}
        </div>
      </SectionCard>

      {query.isLoading ? (
        <p role="status" className="text-sm text-[var(--app-muted-foreground)]">
          Đang tải báo cáo…
        </p>
      ) : query.isError ? (
        <div
          role="alert"
          className="rounded-xl border border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] px-4 py-3 text-sm text-[var(--app-danger)]"
        >
          <p className="font-semibold">Không tải được báo cáo đổi trả.</p>
          <p className="mt-1">
            {getApiErrorMessage(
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
      ) : report ? (
        <AfterSalesSummaryCards summary={report.summary} />
      ) : (
        <p className="text-sm text-[var(--app-muted-foreground)]">
          Không có dữ liệu báo cáo.
        </p>
      )}
    </div>
  );
}
