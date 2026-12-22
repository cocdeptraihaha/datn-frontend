"use client";

import { SectionCard } from "@/components/admin/AdminUI";
import { DatePicker } from "@/components/ui/date-picker";
import { DateRangePresets } from "@/components/ui/date-range-presets";
import {
  METHOD_LABEL,
  STATUS_LABEL,
  reportSelectClass,
} from "./payment-report-utils";
import type { PaymentReportFiltersState } from "./usePaymentReportFilters";

type PaymentReportFiltersSectionProps = {
  filters: PaymentReportFiltersState;
  exportError: string | null;
};

export default function PaymentReportFiltersSection({
  filters,
  exportError,
}: PaymentReportFiltersSectionProps) {
  return (
    <SectionCard
      title="Bộ lọc báo cáo"
      description="Lọc theo khoảng ngày, phương thức và trạng thái thanh toán của đơn."
    >
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label
            htmlFor="report-from"
            className="block text-xs font-semibold text-[var(--app-card-foreground)]"
          >
            Từ ngày
          </label>
          <DatePicker
            id="report-from"
            mode="date"
            value={filters.from}
            onChange={filters.setFrom}
            errorId="report-from-error"
            className="mt-1"
          />
        </div>
        <div>
          <label
            htmlFor="report-to"
            className="block text-xs font-semibold text-[var(--app-card-foreground)]"
          >
            Đến ngày
          </label>
          <DatePicker
            id="report-to"
            mode="date"
            value={filters.to}
            onChange={filters.setTo}
            errorId="report-to-error"
            className="mt-1"
          />
        </div>
        <div>
          <label
            htmlFor="report-method"
            className="block text-xs font-semibold text-[var(--app-card-foreground)]"
          >
            Phương thức
          </label>
          <select
            id="report-method"
            value={filters.method}
            onChange={(event) => filters.setMethod(event.target.value)}
            className={`mt-1 ${reportSelectClass}`}
          >
            <option value="">Tất cả</option>
            {Object.entries(METHOD_LABEL).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label
            htmlFor="report-status"
            className="block text-xs font-semibold text-[var(--app-card-foreground)]"
          >
            Trạng thái đơn
          </label>
          <select
            id="report-status"
            value={filters.status}
            onChange={(event) => filters.setStatus(event.target.value)}
            className={`mt-1 ${reportSelectClass}`}
          >
            <option value="">Tất cả</option>
            {Object.entries(STATUS_LABEL).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>
      </div>
      <DateRangePresets className="mt-3" onSelect={filters.setRange} />
      {filters.hasFilters ? (
        <div className="mt-3">
          <button
            type="button"
            onClick={filters.resetFilters}
            className="rounded-lg border border-[var(--app-border)] px-3 py-1.5 text-xs font-semibold text-[var(--app-card-foreground)] hover:bg-[var(--app-muted)]"
          >
            Xóa bộ lọc
          </button>
        </div>
      ) : null}
      {exportError ? (
        <p role="alert" className="mt-3 text-sm text-[var(--app-danger)]">
          {exportError}
        </p>
      ) : null}
    </SectionCard>
  );
}
