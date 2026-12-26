"use client";

import { useState, type FormEvent } from "react";
import { History, RefreshCw, Search } from "lucide-react";
import { useAdminAccess } from "@/components/admin/AdminAccessProvider";
import { TablePagination } from "@/components/admin/TablePagination";
import useInventoryMovements from "./useInventoryMovements";
import type { InventoryMovement } from "./types";

const actionLabels: Record<string, string> = {
  manual_adjustment: "Điều chỉnh thủ công",
  order_fulfill: "Xuất kho đơn hàng",
  return_restock: "Nhập lại hàng trả",
  after_sale_exchange_ship: "Xuất hàng đổi trả",
  after_sale_restock: "Nhập kho sau bán",
  backfill: "Đồng bộ tồn kho ban đầu",
  order_cancel_restore: "Hoàn kho do hủy đơn",
  purchase_receive: "Nhập kho",
  other: "Khác",
};

type Filters = { search: string; action_type: string; from: string; to: string };
const emptyFilters: Filters = { search: "", action_type: "", from: "", to: "" };
const fieldClass = "w-full rounded-lg border border-[var(--app-border)] bg-[var(--app-card)] px-3 py-2 text-sm text-[var(--app-card-foreground)] focus:outline-none focus:ring-2 focus:ring-[var(--app-focus)]";
const mutedButton = "rounded-lg border border-[var(--app-border)] px-3 py-2 text-sm font-semibold text-[var(--app-card-foreground)] hover:bg-[var(--app-muted)] disabled:opacity-50";

const dateTime = new Intl.DateTimeFormat("vi-VN", {
  dateStyle: "short",
  timeStyle: "medium",
  timeZone: "Asia/Ho_Chi_Minh",
});

function formatTime(value: string | null) {
  const timestamp = value ? new Date(value) : null;
  return timestamp && Number.isFinite(timestamp.getTime()) ? dateTime.format(timestamp) : "—";
}

function referenceLabel(reference: InventoryMovement["reference"]) {
  if (reference?.kind === "after_sale_request") return reference.id ? "Yêu cầu sau bán #" + reference.id : "Yêu cầu sau bán";
  if (reference?.kind === "demo_seed") return "Dữ liệu mẫu";
  if (reference?.kind === "legacy_stock_quantity") return "Đồng bộ tồn cũ";
  return "—";
}

export default function InventoryHistoryPanel() {
  const { tenantId, loading, can } = useAdminAccess();
  if (loading) {
    return <p role="status" className="admin-card p-6 text-sm text-[var(--app-muted-foreground)]">Đang xác định cửa hàng...</p>;
  }
  if (!tenantId || !can("inventory.view")) {
    return <p role="alert" className="admin-card p-6 text-sm text-[var(--app-muted-foreground)]">Bạn không có quyền xem lịch sử tồn kho của cửa hàng này.</p>;
  }
  // Reset pagination/filters on shop switch, and never reuse another tenant's data.
  return <InventoryHistoryContent key={tenantId} tenantId={tenantId} />;
}

function InventoryHistoryContent({ tenantId }: { tenantId: string }) {
  const [draft, setDraft] = useState<Filters>(emptyFilters);
  const [filters, setFilters] = useState<Filters>(emptyFilters);
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(20);
  const [dateError, setDateError] = useState("");
  const params = {
    page,
    per_page: perPage,
    ...(filters.search ? { search: filters.search } : {}),
    ...(filters.action_type ? { action_type: filters.action_type } : {}),
    ...(filters.from ? { from: filters.from } : {}),
    ...(filters.to ? { to: filters.to } : {}),
  };
  const query = useInventoryMovements(tenantId, params);
  const result = query.data;
  const hasFilters = Object.values(filters).some(Boolean);

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (draft.from && draft.to) {
      const days = (Date.parse(draft.to) - Date.parse(draft.from)) / 86_400_000;
      if (days < 0 || days > 365) {
        setDateError(days < 0 ? "Ngày đến phải từ ngày bắt đầu trở đi." : "Khoảng thời gian tối đa là 366 ngày.");
        return;
      }
    }
    setDateError("");
    setPage(1);
    setFilters({ ...draft, search: draft.search.trim() });
  }

  function clearFilters() {
    setDateError("");
    setDraft(emptyFilters);
    setFilters(emptyFilters);
    setPage(1);
  }

  return (
    <div className="space-y-4">
      <section className="admin-card p-4" aria-label="Bộ lọc lịch sử tồn kho">
        <p className="mb-4 text-sm text-[var(--app-muted-foreground)]">
          Tra cứu các biến động tồn kho đã được ghi nhận. Ngày lọc và thời gian hiển thị theo giờ Việt Nam.
        </p>
        <form onSubmit={applyFilters} className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <label className="space-y-1 text-xs font-semibold text-[var(--app-card-foreground)]">
            <span>Tìm sản phẩm / SKU</span>
            <input value={draft.search} onChange={(event) => setDraft({ ...draft, search: event.target.value })} maxLength={120} placeholder="Tên sản phẩm hoặc mã SKU" className={fieldClass} />
          </label>
          <label className="space-y-1 text-xs font-semibold text-[var(--app-card-foreground)]">
            <span>Loại biến động</span>
            <select value={draft.action_type} onChange={(event) => setDraft({ ...draft, action_type: event.target.value })} className={fieldClass}>
              <option value="">Tất cả biến động</option>
              {Object.entries(actionLabels).map(([type, label]) => <option key={type} value={type}>{label}</option>)}
            </select>
          </label>
          <label className="space-y-1 text-xs font-semibold text-[var(--app-card-foreground)]">
            <span>Từ ngày</span>
            <input type="date" min="1970-01-01" max="2100-12-31" value={draft.from} onChange={(event) => setDraft({ ...draft, from: event.target.value })} className={fieldClass} aria-invalid={!!dateError} />
          </label>
          <label className="space-y-1 text-xs font-semibold text-[var(--app-card-foreground)]">
            <span>Đến ngày</span>
            <input type="date" min="1970-01-01" max="2100-12-31" value={draft.to} onChange={(event) => setDraft({ ...draft, to: event.target.value })} className={fieldClass} aria-invalid={!!dateError} />
          </label>
          <div className="flex flex-wrap items-center gap-2 sm:col-span-2 xl:col-span-4">
            <button type="submit" className="inline-flex items-center gap-2 rounded-lg bg-[var(--app-primary)] px-4 py-2 text-sm font-semibold text-[var(--app-primary-foreground)]">
              <Search className="h-4 w-4" aria-hidden="true" /> Áp dụng
            </button>
            <button type="button" onClick={clearFilters} className={mutedButton}>Xóa bộ lọc</button>
            <button type="button" onClick={() => void query.refetch()} disabled={query.isFetching} className={mutedButton + " ml-auto inline-flex items-center gap-2"}>
              <RefreshCw className={"h-4 w-4" + (query.isFetching ? " animate-spin" : "")} aria-hidden="true" /> Làm mới lịch sử
            </button>
          </div>
          {dateError && <p role="alert" className="text-sm text-[var(--app-danger)] sm:col-span-2 xl:col-span-4">{dateError}</p>}
        </form>
      </section>

      <section className="admin-card overflow-hidden" aria-label="Bảng lịch sử tồn kho" aria-busy={query.isFetching}>
        {query.isPending ? (
          <p role="status" className="p-12 text-center text-sm text-[var(--app-muted-foreground)]">Đang tải lịch sử tồn kho...</p>
        ) : query.isError ? (
          <div role="alert" className="space-y-3 p-8 text-center">
            <p className="text-sm font-medium text-[var(--app-danger)]">Không thể tải lịch sử tồn kho. Vui lòng thử lại.</p>
            <button type="button" className={mutedButton} onClick={() => void query.refetch()}>Thử lại</button>
          </div>
        ) : result?.rows.length === 0 ? (
          <div className="space-y-2 p-12 text-center">
            <History className="mx-auto h-10 w-10 text-[var(--app-muted-foreground)]" aria-hidden="true" />
            <p className="font-semibold text-[var(--app-card-foreground)]">{hasFilters ? "Không có biến động phù hợp bộ lọc" : "Chưa có lịch sử tồn kho"}</p>
            <p className="text-sm text-[var(--app-muted-foreground)]">{hasFilters ? "Thử thay đổi điều kiện tìm kiếm." : "Các biến động tồn kho được hệ thống ghi nhận sẽ xuất hiện tại đây."}</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="whitespace-nowrap bg-[var(--app-muted)] text-xs font-semibold text-[var(--app-muted-foreground)]">
                <tr>
                  <th scope="col" className="px-4 py-3">Thời gian</th>
                  <th scope="col" className="px-4 py-3">Sản phẩm / SKU</th>
                  <th scope="col" className="px-4 py-3">Kho</th>
                  <th scope="col" className="px-4 py-3">Loại biến động</th>
                  <th scope="col" className="px-4 py-3 text-right">Thay đổi</th>
                  <th scope="col" className="px-4 py-3 text-right">Tồn trước</th>
                  <th scope="col" className="px-4 py-3 text-right">Tồn sau</th>
                  <th scope="col" className="px-4 py-3">Tham chiếu</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--app-border)] text-[var(--app-card-foreground)]">
                {result?.rows.map((row) => (
                  <tr key={row.id} className="hover:bg-[var(--app-muted)]">
                    <td className="whitespace-nowrap px-4 py-3">{formatTime(row.created_at)}</td>
                    <td className="min-w-44 px-4 py-3">
                      <p className="font-semibold">{row.variant?.product_name || "Biến thể #" + row.variant_id}</p>
                      <p className="text-xs text-[var(--app-muted-foreground)]">{row.variant?.sku || "SKU không còn khả dụng"}</p>
                    </td>
                    <td className="min-w-28 px-4 py-3">{row.location?.name ?? "Kho #" + row.location_id}</td>
                    <td className="min-w-32 px-4 py-3">{actionLabels[row.action_type] ?? actionLabels.other}</td>
                    <td className={"whitespace-nowrap px-4 py-3 text-right font-semibold tabular-nums " + (row.quantity_delta < 0 ? "text-[var(--app-danger)]" : row.quantity_delta > 0 ? "text-emerald-600 dark:text-emerald-400" : "")}>
                      {row.quantity_delta > 0 ? "+" : ""}{row.quantity_delta}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">{row.balance_before ?? "—"}</td>
                    <td className="px-4 py-3 text-right font-semibold tabular-nums">{row.balance_after}</td>
                    <td className="min-w-32 px-4 py-3 text-[var(--app-muted-foreground)]">{referenceLabel(row.reference)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {result && !query.isError && (
          <>
            <div className="flex items-center justify-end gap-2 border-t border-[var(--app-border)] px-4 py-2 text-xs text-[var(--app-muted-foreground)]">
              <label htmlFor="movement-page-size">Số dòng mỗi trang</label>
              <select id="movement-page-size" value={perPage} onChange={(event) => { setPerPage(Number(event.target.value)); setPage(1); }} className="rounded border border-[var(--app-border)] bg-[var(--app-card)] px-2 py-1 text-[var(--app-card-foreground)]">
                {[20, 50, 100].map((size) => <option key={size} value={size}>{size}</option>)}
              </select>
            </div>
            <TablePagination page={result.page} lastPage={result.lastPage} total={result.total} perPage={result.perPage} itemLabel="biến động" busy={query.isFetching} onPageChange={(nextPage) => setPage(Math.min(result.lastPage, Math.max(1, nextPage)))} />
          </>
        )}
      </section>
    </div>
  );
}
