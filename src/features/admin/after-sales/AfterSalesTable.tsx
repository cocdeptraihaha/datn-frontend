"use client";

import Link from "next/link";
import { Inbox, RefreshCw } from "lucide-react";
import { TablePagination } from "@/components/admin/TablePagination";
import { formatDateTime } from "@/lib/format";
import type { AdminPageInfo } from "@/lib/query-results";
import {
  afterSalesTypeShortLabel,
  primaryActionForRow,
  requestCode,
  requestSummaryValue,
  type AfterSalesRowAction,
} from "./after-sales-utils";
import {
  AfterSalesStatusBadge,
  afterSalesPrimaryButtonClass,
  afterSalesSecondaryButtonClass,
} from "./AfterSalesShared";
import type { AfterSalesRequestRow } from "./types";

export default function AfterSalesTable({
  loading,
  rows,
  hasFilters,
  pageInfo,
  isFetching,
  canProcess,
  isOwner,
  busyRowId,
  onPageChange,
  onAction,
}: {
  loading: boolean;
  rows: AfterSalesRequestRow[];
  hasFilters: boolean;
  pageInfo: AdminPageInfo | null;
  isFetching: boolean;
  canProcess: boolean;
  isOwner: boolean;
  busyRowId: string | number | null;
  onPageChange: (page: number) => void;
  onAction: (
    action: AfterSalesRowAction,
    row: AfterSalesRequestRow,
  ) => void;
}) {
  return (
    <div className="admin-card overflow-hidden">
      {loading ? (
        <div className="flex flex-col items-center justify-center gap-3 py-20">
          <RefreshCw
            className="h-8 w-8 animate-spin text-[var(--app-accent-foreground)]"
            aria-hidden="true"
          />
          <p className="text-sm font-medium text-[var(--app-muted-foreground)]">
            Đang nạp danh sách yêu cầu đổi trả / hoàn tiền…
          </p>
        </div>
      ) : rows.length === 0 ? (
        <div className="space-y-2 py-16 text-center text-[var(--app-muted-foreground)]">
          <Inbox className="mx-auto h-10 w-10" aria-hidden="true" />
          <p className="text-sm font-semibold text-[var(--app-card-foreground)]">
            Chưa có yêu cầu đổi trả / hoàn tiền
          </p>
          <p className="text-xs">
            {hasFilters
              ? "Thử bỏ bớt bộ lọc để xem thêm yêu cầu."
              : "Yêu cầu khách gửi từ chi tiết đơn hàng sẽ xuất hiện tại đây."}
          </p>
        </div>
      ) : (
        <div className="overflow-hidden md:overflow-x-auto">
          <table className="block w-full text-left text-sm md:table">
            <thead className="hidden border-b border-[var(--app-border)] bg-[var(--app-muted)] text-xs font-bold uppercase tracking-wider text-[var(--app-muted-foreground)] md:table-header-group">
              <tr>
                <th className="px-5 py-3.5">Mã yêu cầu</th>
                <th className="px-5 py-3.5">Khách hàng</th>
                <th className="px-5 py-3.5">Hình thức</th>
                <th className="px-5 py-3.5 text-right">Số tiền</th>
                <th className="px-5 py-3.5">Trạng thái</th>
                <th className="px-5 py-3.5 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="block divide-y divide-[var(--app-border)] md:table-row-group">
              {rows.map((row) => {
                const primary = primaryActionForRow(row, {
                  canProcess,
                  isOwner,
                });
                const busy =
                  busyRowId !== null && String(busyRowId) === String(row.id);
                return (
                  <tr
                    key={String(row.id)}
                    data-testid={`after-sales-row-${String(row.id)}`}
                    className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-3 gap-y-2 p-4 transition-colors hover:bg-[var(--app-muted)] md:table-row md:p-0"
                  >
                    <td className="col-start-1 row-start-1 block min-w-0 md:table-cell md:px-5 md:py-4">
                      <div className="whitespace-nowrap font-bold text-[var(--app-card-foreground)]">
                        {requestCode(row)}
                      </div>
                      <div className="mt-0.5 break-words text-[11px] text-[var(--app-muted-foreground)]">
                        {row.order_id ? (
                          <Link
                            href={`/admin/orders/${row.order_id}`}
                            className="hover:underline"
                          >
                            {row.order_number || `Đơn #${row.order_id}`}
                          </Link>
                        ) : (
                          row.order_number || "—"
                        )}
                      </div>
                      {row.created_at ? (
                        <div className="text-[11px] text-[var(--app-muted-foreground)]">
                          {formatDateTime(row.created_at)}
                        </div>
                      ) : null}
                    </td>
                    <td className="col-span-2 row-start-2 block min-w-0 text-xs md:table-cell md:px-5 md:py-4">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span className="font-semibold text-[var(--app-card-foreground)]">
                          {row.customer_name || "—"}
                        </span>
                        {row.customer_phone ? (
                          <span className="text-[var(--app-muted-foreground)]">
                            {row.customer_phone}
                          </span>
                        ) : null}
                      </div>
                    </td>
                    <td className="col-start-1 row-start-3 block text-xs font-medium text-[var(--app-card-foreground)] md:table-cell md:px-5 md:py-4">
                      <span className="text-[11px] font-semibold uppercase tracking-wide text-[var(--app-muted-foreground)] md:hidden">
                        Hình thức:{" "}
                      </span>
                      {afterSalesTypeShortLabel(row.type)}
                    </td>
                    <td className="col-start-2 row-start-3 block justify-self-end whitespace-nowrap text-right text-xs font-semibold tabular-nums text-[var(--app-card-foreground)] md:table-cell md:px-5 md:py-4">
                      <span className="text-[11px] font-semibold uppercase tracking-wide text-[var(--app-muted-foreground)] md:hidden">
                        Số tiền:{" "}
                      </span>
                      {requestSummaryValue(row)}
                    </td>
                    <td className="col-start-2 row-start-1 block justify-self-end md:table-cell md:px-5 md:py-4">
                      <AfterSalesStatusBadge status={row.status} />
                    </td>
                    <td className="col-span-2 row-start-4 block md:table-cell md:px-5 md:py-4 md:text-right">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => onAction(primary.action, row)}
                        className={`${
                          primary.action === "detail"
                            ? afterSalesSecondaryButtonClass
                            : afterSalesPrimaryButtonClass
                        } w-full whitespace-nowrap md:w-auto`}
                      >
                        {primary.label}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {pageInfo ? (
        <TablePagination
          page={pageInfo.page}
          lastPage={pageInfo.lastPage}
          total={pageInfo.total}
          perPage={pageInfo.perPage}
          itemLabel="yêu cầu"
          busy={isFetching}
          onPageChange={onPageChange}
        />
      ) : null}
    </div>
  );
}
