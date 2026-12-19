"use client";

import { SectionCard } from "@/components/admin/AdminUI";
import {
  STATUS_FILTER_OPTIONS,
  reconciliationSelectClass,
} from "./reconciliation-params";
import type { ReconciliationStatus } from "./types";

type ReconciliationFiltersProps = {
  statusFilter: ReconciliationStatus;
  onStatusChange: (value: ReconciliationStatus) => void;
  orderIdFilter: string;
  onOrderIdChange: (value: string) => void;
  hasActiveFilters: boolean;
  onResetFilters: () => void;
};

export default function ReconciliationFilters({
  statusFilter,
  onStatusChange,
  orderIdFilter,
  onOrderIdChange,
  hasActiveFilters,
  onResetFilters,
}: ReconciliationFiltersProps) {
  return (
    <SectionCard
      title="Bộ lọc ngoại lệ"
      description="Lọc theo trạng thái xử lý hoặc mã đơn hàng."
    >
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label
            htmlFor="recon-status-filter"
            className="block text-xs font-semibold text-[var(--app-card-foreground)]"
          >
            Trạng thái
          </label>
          <select
            id="recon-status-filter"
            value={statusFilter}
            onChange={(event) =>
              onStatusChange(event.target.value as ReconciliationStatus)
            }
            className={`mt-1 ${reconciliationSelectClass}`}
          >
            {STATUS_FILTER_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label
            htmlFor="recon-order-filter"
            className="block text-xs font-semibold text-[var(--app-card-foreground)]"
          >
            Mã đơn hàng (ID)
          </label>
          <input
            id="recon-order-filter"
            type="number"
            min={1}
            inputMode="numeric"
            value={orderIdFilter}
            onChange={(event) => onOrderIdChange(event.target.value)}
            placeholder="Ví dụ: 123"
            className={`mt-1 ${reconciliationSelectClass}`}
          />
        </div>
      </div>
      {hasActiveFilters ? (
        <div className="mt-3">
          <button
            type="button"
            onClick={onResetFilters}
            className="rounded-lg border border-[var(--app-border)] px-3 py-1.5 text-xs font-semibold text-[var(--app-card-foreground)] hover:bg-[var(--app-muted)]"
          >
            Xóa bộ lọc
          </button>
        </div>
      ) : null}
    </SectionCard>
  );
}
