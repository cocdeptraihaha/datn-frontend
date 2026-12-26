"use client";

import OrderNumberLink from "@/components/admin/OrderNumberLink";
import { TriangleAlert } from "lucide-react";
import { EmptyState, SectionCard, StatusPill } from "@/components/admin/AdminUI";
import { TablePagination } from "@/components/admin/TablePagination";
import { formatMoney } from "@/lib/format";
import {
  ISSUE_LABEL,
  SOURCE_LABEL,
  STATUS_LABEL,
  issueTone,
} from "./reconciliation-params";
import type { ReconciliationListState } from "./useReconciliationList";

type ReconciliationsTableProps = {
  list: ReconciliationListState;
  canUpdate: boolean;
  onSelect: (id: number) => void;
};

export default function ReconciliationsTable({
  list,
  canUpdate,
  onSelect,
}: ReconciliationsTableProps) {
  const { query, rows, pageInfo, meta, setPage, hasActiveFilters } = list;

  return (
    <SectionCard
      title="Ngoại lệ theo bộ lọc"
      description={
        query.isError
          ? "Không tải được danh sách ngoại lệ"
          : `${Number(meta.total ?? rows.length).toLocaleString("vi-VN")} ngoại lệ`
      }
    >
      {query.isLoading ? (
        <p role="status" className="p-5 text-sm text-[var(--app-muted-foreground)]">
          Đang tải…
        </p>
      ) : query.isError ? (
        <div role="alert" className="p-5 text-sm text-[var(--app-danger)]">
          <p className="font-semibold">Không tải được danh sách đối soát.</p>
          <p className="mt-1 text-[var(--app-danger)]">
            {(query.error as { response?: { data?: { message?: string } } })
              ?.response?.data?.message ??
              "Lỗi kết nối hoặc bạn không có quyền xem dữ liệu này."}
          </p>
          <button
            type="button"
            onClick={() => void query.refetch()}
            className="mt-3 rounded-lg border border-[var(--app-danger-border)] bg-[var(--app-card)] px-3 py-1.5 text-xs font-semibold text-[var(--app-danger)] hover:bg-[var(--app-danger-bg)]"
          >
            Thử lại
          </button>
        </div>
      ) : rows.length === 0 ? (
        <EmptyState
          icon={TriangleAlert}
          title="Không có ngoại lệ"
          description={
            hasActiveFilters
              ? "Không có ngoại lệ khớp bộ lọc hiện tại."
              : "Mọi giao dịch đã khớp. Ngoại lệ mới sẽ xuất hiện tại đây."
          }
        />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[var(--app-border)] bg-[var(--app-muted)] text-[11px] uppercase tracking-wide text-[var(--app-muted-foreground)]">
              <tr>
                <th className="px-5 py-3 font-semibold">Loại</th>
                <th className="px-5 py-3 font-semibold">Đơn</th>
                <th className="px-5 py-3 font-semibold">Nguồn</th>
                <th className="px-5 py-3 text-right font-semibold">Dự kiến</th>
                <th className="px-5 py-3 text-right font-semibold">Thực nhận</th>
                <th className="px-5 py-3 font-semibold">Tài khoản</th>
                <th className="px-5 py-3 font-semibold">Mã giao dịch</th>
                <th className="px-5 py-3 font-semibold">Trạng thái</th>
                <th className="px-5 py-3 font-semibold">Phụ trách</th>
                <th className="px-5 py-3 text-right font-semibold">Thời điểm</th>
                <th className="px-5 py-3 text-right font-semibold">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--app-border)]">
              {rows.map((row) => (
                <tr key={row.id} className="hover:bg-[var(--app-muted)]">
                  <td className="px-5 py-3">
                    <span
                      className={`inline-flex rounded-md px-2 py-0.5 text-[11px] font-semibold ${issueTone(row.issue ?? "")}`}
                    >
                      {row.issue ? ISSUE_LABEL[row.issue] ?? row.issue : "—"}
                    </span>
                  </td>
                  <td className="px-5 py-3 font-medium text-[var(--app-card-foreground)]">
                    <OrderNumberLink orderId={row.order_id} orderNumber={row.order_number} />
                  </td>
                  <td className="px-5 py-3 text-[var(--app-muted-foreground)]">
                    {row.source ? SOURCE_LABEL[row.source] ?? row.source : "—"}
                  </td>
                  <td className="px-5 py-3 text-right tabular-nums text-[var(--app-card-foreground)]">
                    {row.expected_dong === null || row.expected_dong === undefined
                      ? "—"
                      : formatMoney(row.expected_dong)}
                  </td>
                  <td className="px-5 py-3 text-right tabular-nums font-semibold text-[var(--app-card-foreground)]">
                    {row.received_dong === null || row.received_dong === undefined
                      ? "—"
                      : formatMoney(row.received_dong)}
                  </td>
                  <td className="px-5 py-3 text-[var(--app-muted-foreground)]">
                    {row.account_matches_shop === false
                      ? `Không khớp${row.received_account_last4 ? ` (…${row.received_account_last4})` : ""}`
                      : row.account_matches_shop === true
                        ? "Khớp"
                        : "—"}
                  </td>
                  <td className="px-5 py-3 font-mono text-xs text-[var(--app-muted-foreground)]">
                    {row.transaction_id ?? row.transfer_code ?? "—"}
                  </td>
                  <td className="px-5 py-3">
                    <StatusPill
                      status={row.status}
                      label={STATUS_LABEL[row.status] ?? row.status}
                    />
                  </td>
                  <td className="px-5 py-3 text-[var(--app-muted-foreground)]">
                    {row.assignee?.name ??
                      (row.assignee_id ? `#${row.assignee_id}` : "Chưa phân công")}
                  </td>
                  <td className="px-5 py-3 text-right text-xs text-[var(--app-muted-foreground)]">
                    {new Date(row.created_at).toLocaleString("vi-VN")}
                  </td>
                  <td className="px-5 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => onSelect(row.id)}
                      className="rounded-lg border border-[var(--app-border)] px-2.5 py-1.5 text-xs font-semibold text-[var(--app-card-foreground)] hover:bg-[var(--app-muted)]"
                    >
                      {canUpdate ? "Xem / xử lý" : "Xem chi tiết"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {pageInfo && (
        <TablePagination
          page={pageInfo.page}
          lastPage={pageInfo.lastPage}
          total={pageInfo.total}
          perPage={pageInfo.perPage}
          itemLabel="ngoại lệ"
          busy={query.isFetching}
          onPageChange={setPage}
        />
      )}
    </SectionCard>
  );
}
