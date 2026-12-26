"use client";

import { Search } from "lucide-react";
import { FINANCIAL_STATUS, FULFILLMENT_STATUS } from "@/lib/orderStatus";

export default function OrderFiltersBar({
  search,
  onSearchChange,
  financialFilter,
  onFinancialChange,
  fulfillmentFilter,
  onFulfillmentChange,
  codPendingRemittance,
  onCodPendingRemittanceChange,
  hasFilters,
  onClearFilters,
  onSearchSubmit,
}: {
  search: string;
  onSearchChange: (value: string) => void;
  financialFilter: string;
  onFinancialChange: (value: string) => void;
  fulfillmentFilter: string;
  onFulfillmentChange: (value: string) => void;
  codPendingRemittance: boolean;
  onCodPendingRemittanceChange: (value: boolean) => void;
  hasFilters: boolean;
  onClearFilters: () => void;
  onSearchSubmit: (e: React.FormEvent) => void;
}) {
  return (
    <div className="admin-card p-4 flex flex-col lg:flex-row lg:items-center gap-3">
      <form onSubmit={onSearchSubmit} className="w-full lg:max-w-md relative">
        <Search className="h-4 w-4 text-[var(--app-muted-foreground)] absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          placeholder="Tìm theo mã đơn, người nhận, SĐT..."
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          className="w-full pl-9 pr-4 py-2 bg-[var(--app-muted)] border border-[var(--app-border)] rounded-lg text-sm text-[var(--app-card-foreground)] focus:outline-none focus:ring-2 focus:ring-[var(--app-focus)] focus:border-[var(--app-focus)]"
        />
      </form>

      <div className="flex flex-col sm:flex-row gap-3 lg:ml-auto">
        <label className="flex items-center gap-2 text-xs font-semibold text-[var(--app-muted-foreground)]">
          Thanh toán
          <select
            value={financialFilter}
            onChange={(e) => onFinancialChange(e.target.value)}
            className="px-3 py-2 text-sm font-normal border border-[var(--app-border)] rounded-lg bg-[var(--app-card)] text-[var(--app-card-foreground)] focus:outline-none focus:ring-2 focus:ring-[var(--app-focus)] focus:border-[var(--app-focus)]"
          >
            <option value="">Tất cả</option>
            {Object.entries(FINANCIAL_STATUS).map(([value, meta]) => (
              <option key={value} value={value}>
                {meta.label}
              </option>
            ))}
          </select>
        </label>

        <label className="flex items-center gap-2 text-xs font-semibold text-[var(--app-muted-foreground)]">
          Giao hàng
          <select
            value={fulfillmentFilter}
            onChange={(e) => onFulfillmentChange(e.target.value)}
            className="px-3 py-2 text-sm font-normal border border-[var(--app-border)] rounded-lg bg-[var(--app-card)] text-[var(--app-card-foreground)] focus:outline-none focus:ring-2 focus:ring-[var(--app-focus)] focus:border-[var(--app-focus)]"
          >
            <option value="">Tất cả</option>
            {Object.entries(FULFILLMENT_STATUS).map(([value, meta]) => (
              <option key={value} value={value}>
                {meta.label}
              </option>
            ))}
          </select>
        </label>

        <label className="flex items-center gap-2 text-xs font-semibold text-[var(--app-muted-foreground)]">
          <input type="checkbox" checked={codPendingRemittance} onChange={(event) => onCodPendingRemittanceChange(event.target.checked)} />
          COD chưa chuyển về shop
        </label>
        {hasFilters && (
          <button
            type="button"
            onClick={onClearFilters}
            className="px-3 py-2 text-sm font-semibold text-[var(--app-muted-foreground)] border border-[var(--app-border)] rounded-lg hover:bg-[var(--app-muted)] transition-colors"
          >
            Xóa lọc
          </button>
        )}
      </div>
    </div>
  );
}
