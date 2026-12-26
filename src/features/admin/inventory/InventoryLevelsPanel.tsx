"use client";

import {
  MapPin,
  Package,
  RefreshCw,
  Search,
} from "lucide-react";
import { TablePagination } from "@/components/admin/TablePagination";
import type { AdminPageInfo } from "@/lib/query-results";
import type { InventoryLevel, InventoryLocation } from "./types";

export default function InventoryLevelsPanel({
  lowStock,
  onLowStockChange,
  pageInfo,
  onPageChange,
  selectedLocation,
  onLocationChange,
  search,
  onSearchChange,
  onSearchSubmit,
  locations,
  levels,
  loading,
  isPending,
  isAdjusting,
  onAdjust,
}: {
  lowStock: boolean;
  onLowStockChange: (enabled: boolean) => void;
  pageInfo: AdminPageInfo | null;
  onPageChange: (page: number) => void;
  selectedLocation: string;
  onLocationChange: (value: string) => void;
  search: string;
  onSearchChange: (value: string) => void;
  onSearchSubmit: (e: React.FormEvent) => void;
  locations: InventoryLocation[];
  levels: InventoryLevel[];
  loading: boolean;
  isPending: (id: number) => boolean;
  isAdjusting: boolean;
  onAdjust: (level: InventoryLevel) => void;
}) {
  return (
    <>
      <div className="admin-card p-4 flex flex-col md:flex-row items-center gap-4">
        <div className="flex items-center gap-2 w-full md:w-auto overflow-x-auto pb-2 md:pb-0">
          <MapPin className="h-4 w-4 text-[var(--app-muted-foreground)] hidden md:block" />
          <select
            value={selectedLocation}
            onChange={(e) => onLocationChange(e.target.value)}
            className="w-full md:w-48 pl-3 pr-8 py-2 bg-[var(--app-muted)] border border-[var(--app-border)] rounded-lg text-sm text-[var(--app-card-foreground)] focus:outline-none focus:ring-2 focus:ring-[var(--app-focus)] focus:border-[var(--app-focus)]"
          >
            <option value="all">Tất cả chi nhánh</option>
            {locations.map((loc) => (
              <option key={loc.id} value={loc.id}>
                {loc.name}
              </option>
            ))}
          </select>
        </div>

        <label className="flex shrink-0 items-center gap-2 text-sm">
          <input type="checkbox" checked={lowStock} onChange={(event) => onLowStockChange(event.target.checked)} />
          Tồn khả dụng ≤ 10
        </label>
        <form onSubmit={onSearchSubmit} className="w-full md:w-96 relative">
          <Search className="h-4 w-4 text-[var(--app-muted-foreground)] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Tìm theo mã SKU, tên sản phẩm..."
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            className="w-full pl-9 pr-4 py-2 bg-[var(--app-muted)] border border-[var(--app-border)] rounded-lg text-sm text-[var(--app-card-foreground)] focus:outline-none focus:ring-2 focus:ring-[var(--app-focus)] focus:border-[var(--app-focus)]"
          />
        </form>
      </div>

      <div className="admin-card overflow-hidden">
        {loading ? (
          <div className="py-20 flex flex-col items-center justify-center gap-3">
            <RefreshCw className="h-8 w-8 animate-spin text-[var(--app-accent-foreground)]" />
            <p className="text-sm font-medium text-[var(--app-muted-foreground)]">
              Đang nạp dữ liệu tồn kho...
            </p>
          </div>
        ) : levels.length === 0 ? (
          <div className="py-16 text-center text-[var(--app-muted-foreground)] space-y-2">
            <Package className="h-10 w-10 text-[var(--app-muted-foreground)] mx-auto" />
            <p className="text-sm font-semibold text-[var(--app-card-foreground)]">
              Không tìm thấy dữ liệu
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm whitespace-nowrap">
              <thead className="bg-[var(--app-muted)] border-b border-[var(--app-border)] text-[var(--app-muted-foreground)] text-xs font-bold uppercase tracking-wider">
                <tr>
                  <th className="py-3.5 px-6">Sản phẩm / SKU</th>
                  <th className="py-3.5 px-6">Chi nhánh (Location)</th>
                  <th className="py-3.5 px-6 text-right">Available</th>
                  <th className="py-3.5 px-6 text-right">On Hand</th>
                  <th className="py-3.5 px-6 text-right">Committed</th>
                  <th className="py-3.5 px-6 text-right">Incoming</th>
                  <th className="py-3.5 px-6 text-center">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--app-border)]">
                {levels.map((lvl) => (
                  <tr
                    key={lvl.id}
                    aria-busy={isPending(lvl.id)}
                    className="hover:bg-[var(--app-muted)] transition-colors"
                  >
                    <td className="py-4 px-6">
                      <div className="font-bold text-[var(--app-card-foreground)]">
                        {lvl.variant?.sku ?? `#${lvl.variant_id}`}
                      </div>
                      <div className="text-xs text-[var(--app-muted-foreground)] mt-0.5 font-mono">
                        variant #{lvl.variant_id}
                      </div>
                    </td>
                    <td className="py-4 px-6 text-[var(--app-card-foreground)] font-medium">
                      {lvl.location?.name ?? `#${lvl.location_id}`}
                    </td>
                    <td className="py-4 px-6 text-right">
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-bold bg-[var(--app-accent)] text-[var(--app-accent-foreground)]">
                        {lvl.available}
                      </span>
                    </td>
                    <td className="py-4 px-6 text-right font-semibold text-[var(--app-card-foreground)]">
                      {lvl.on_hand}
                    </td>
                    <td className="py-4 px-6 text-right text-[var(--app-muted-foreground)]">
                      {lvl.committed}
                    </td>
                    <td className="py-4 px-6 text-right text-[var(--app-muted-foreground)]">
                      {lvl.incoming}
                    </td>
                    <td className="py-4 px-6 text-center">
                      <button
                        onClick={() => onAdjust(lvl)}
                        disabled={isAdjusting || isPending(lvl.id)}
                        className="inline-flex items-center px-3 py-1.5 bg-[var(--app-muted)] hover:bg-[var(--app-accent)] hover:text-[var(--app-accent-foreground)] text-[var(--app-card-foreground)] text-xs font-semibold rounded-lg transition-colors"
                      >
                        Điều chỉnh
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {pageInfo && <TablePagination page={pageInfo.page} lastPage={pageInfo.lastPage} total={pageInfo.total} perPage={pageInfo.perPage} itemLabel="dòng tồn kho" busy={loading} onPageChange={onPageChange} />}
      </div>
    </>
  );
}
