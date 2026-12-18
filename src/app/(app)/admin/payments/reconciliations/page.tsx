"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { RefreshCw, TriangleAlert } from "lucide-react";
import { EmptyState, PageHeader, SectionCard, StatusPill } from "@/components/admin/AdminUI";
import { useAdminAccess } from "@/components/admin/AdminAccessProvider";
import ReconciliationDetailDialog, {
  type ReconciliationDetail,
  type ReconciliationStatus,
} from "@/components/admin/PaymentReconciliationDetail";
import api from "@/lib/api";
import { adminPageInfo, type AdminPageInfo } from "@/lib/queries";
import { unwrapList, unwrapMeta } from "@/lib/apiEnvelope";
import { formatMoney } from "@/lib/format";
import { TablePagination } from "@/components/admin/TablePagination";

type ReconciliationRow = ReconciliationDetail & {
  status: string;
  created_at: string;
};

const ISSUE_LABEL: Record<string, string> = {
  duplicate: "Giao dịch trùng",
  late: "Thanh toán muộn",
  underpaid: "Thiếu tiền",
  overpaid: "Thừa tiền",
  unmatched_reference: "Sai mã/tài khoản",
  order_not_pending: "Đơn không còn chờ thanh toán",
};

const SOURCE_LABEL: Record<string, string> = {
  bank_hub_ipn: "SePay Bank Hub (sandbox)",
  vnpay: "VNPAY",
};

const STATUS_FILTER_OPTIONS: Array<{ value: ReconciliationStatus; label: string }> = [
  { value: "open", label: "Đang mở" },
  { value: "resolved", label: "Đã xử lý" },
  { value: "dismissed", label: "Đã bỏ qua" },
];

const STATUS_LABEL: Record<string, string> = {
  open: "Đang mở",
  resolved: "Đã xử lý",
  dismissed: "Đã bỏ qua",
};

const issueTone = (issue: string) =>
  issue === "overpaid" || issue === "duplicate"
    ? "bg-[var(--app-warning-bg)] text-[var(--app-warning)]"
    : "bg-[var(--app-danger-bg)] text-[var(--app-danger)]";

const selectClass =
  "w-full rounded-lg border border-[var(--app-border)] bg-[var(--app-card)] px-3 py-2 text-sm text-[var(--app-card-foreground)]";

export default function AdminReconciliationsPage() {
  const { can, loading: accessLoading, tenantId } = useAdminAccess();

  const canView = can("orders.view");

  if (!accessLoading && !canView) {
    return (
      <div className="space-y-5">
        <PageHeader title="Đối soát thanh toán" description="Bạn không có quyền xem đối soát thanh toán." />
      </div>
    );
  }

  if (!tenantId) {
    return (
      <div className="space-y-5">
        <PageHeader title="Đối soát thanh toán" description="Chưa chọn cửa hàng." />
      </div>
    );
  }

  // Remount per shop so pagination and filter state (and its cached page) can
  // never carry from one store to another.
  return <ReconciliationTenantScope key={tenantId} tenantId={tenantId} />;
}

function ReconciliationTenantScope({ tenantId }: { tenantId: string }) {
  const { can, canWrite } = useAdminAccess();
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState<ReconciliationStatus>("open");
  const [orderIdFilter, setOrderIdFilter] = useState("");
  const [selectedId, setSelectedId] = useState<number | null>(null);

  const canUpdate = can("orders.update_status");
  const canManageStaff = can("staff.manage");

  const params: Record<string, string | number> = { page };
  if (statusFilter) params.status = statusFilter;
  const trimmedOrderId = orderIdFilter.trim();
  if (/^\d+$/.test(trimmedOrderId) && Number(trimmedOrderId) > 0) params.order_id = Number(trimmedOrderId);

  const query = useQuery({
    // Tenant is part of the key; without it a shop switch would reuse another
    // shop's cached exceptions.
    queryKey: ["admin", "payment-reconciliations", tenantId, params],
    queryFn: async ({ signal }) =>
      (
        await api.get("/admin/payment-reconciliations", {
          params,
          signal,
          headers: { "X-Tenant-Id": tenantId },
        })
      ).data,
    retry: false,
  });

  const rows = unwrapList<ReconciliationRow>(query.data);
  const pageInfo: AdminPageInfo | null = adminPageInfo(query.data);
  const meta = unwrapMeta(query.data);

  const hasActiveFilters = statusFilter !== "open" || Boolean(orderIdFilter.trim());

  const resetFilters = () => {
    setStatusFilter("open");
    setOrderIdFilter("");
    setPage(1);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Đối soát thanh toán"
        description="Các giao dịch trùng, muộn, thiếu/thừa tiền hoặc sai tài khoản cần xử lý thủ công. Đối soát không tự đổi trạng thái đơn."
        actions={
          <button
            onClick={() => void query.refetch()}
            className="flex items-center gap-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-card)] px-4 py-2 text-sm font-semibold text-[var(--app-card-foreground)] shadow-sm transition-colors hover:bg-[var(--app-muted)]"
          >
            <RefreshCw className={`h-4 w-4 ${query.isFetching ? "animate-spin text-[var(--app-accent-foreground)]" : ""}`} />
            Làm mới
          </button>
        }
      />

      <SectionCard title="Bộ lọc ngoại lệ" description="Lọc theo trạng thái xử lý hoặc mã đơn hàng.">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label htmlFor="recon-status-filter" className="block text-xs font-semibold text-[var(--app-card-foreground)]">
              Trạng thái
            </label>
            <select
              id="recon-status-filter"
              value={statusFilter}
              onChange={(event) => {
                setStatusFilter(event.target.value as ReconciliationStatus);
                setPage(1);
              }}
              className={`mt-1 ${selectClass}`}
            >
              {STATUS_FILTER_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="recon-order-filter" className="block text-xs font-semibold text-[var(--app-card-foreground)]">
              Mã đơn hàng (ID)
            </label>
            <input
              id="recon-order-filter"
              type="number"
              min={1}
              inputMode="numeric"
              value={orderIdFilter}
              onChange={(event) => {
                setOrderIdFilter(event.target.value);
                setPage(1);
              }}
              placeholder="Ví dụ: 123"
              className={`mt-1 ${selectClass}`}
            />
          </div>
        </div>
        {hasActiveFilters ? (
          <div className="mt-3">
            <button
              type="button"
              onClick={resetFilters}
              className="rounded-lg border border-[var(--app-border)] px-3 py-1.5 text-xs font-semibold text-[var(--app-card-foreground)] hover:bg-[var(--app-muted)]"
            >
              Xóa bộ lọc
            </button>
          </div>
        ) : null}
      </SectionCard>

      <SectionCard
        title="Ngoại lệ theo bộ lọc"
        description={
          query.isError ? "Không tải được danh sách ngoại lệ" : `${Number(meta.total ?? rows.length).toLocaleString("vi-VN")} ngoại lệ`
        }
      >
        {query.isLoading ? (
          <p role="status" className="p-5 text-sm text-[var(--app-muted-foreground)]">
            Đang tải…
          </p>
        ) : query.isError ? (
          // Never render an empty list on error: "no exceptions" would be a lie
          // when the request failed (network, 403, etc.).
          <div role="alert" className="p-5 text-sm text-[var(--app-danger)]">
            <p className="font-semibold">Không tải được danh sách đối soát.</p>
            <p className="mt-1 text-[var(--app-danger)]">
              {(query.error as { response?: { data?: { message?: string } } })?.response?.data?.message ??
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
            description={hasActiveFilters ? "Không có ngoại lệ khớp bộ lọc hiện tại." : "Mọi giao dịch đã khớp. Ngoại lệ mới sẽ xuất hiện tại đây."}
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
                      <span className={`inline-flex rounded-md px-2 py-0.5 text-[11px] font-semibold ${issueTone(row.issue ?? "")}`}>
                        {row.issue ? ISSUE_LABEL[row.issue] ?? row.issue : "—"}
                      </span>
                    </td>
                    <td className="px-5 py-3 font-medium text-[var(--app-card-foreground)]">
                      {row.order_number ?? (row.order_id ? `#${row.order_id}` : "—")}
                    </td>
                    <td className="px-5 py-3 text-[var(--app-muted-foreground)]">
                      {row.source ? SOURCE_LABEL[row.source] ?? row.source : "—"}
                    </td>
                    <td className="px-5 py-3 text-right tabular-nums text-[var(--app-card-foreground)]">
                      {row.expected_dong === null || row.expected_dong === undefined ? "—" : formatMoney(row.expected_dong)}
                    </td>
                    <td className="px-5 py-3 text-right tabular-nums font-semibold text-[var(--app-card-foreground)]">
                      {row.received_dong === null || row.received_dong === undefined ? "—" : formatMoney(row.received_dong)}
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
                      <StatusPill status={row.status} label={STATUS_LABEL[row.status] ?? row.status} />
                    </td>
                    <td className="px-5 py-3 text-[var(--app-muted-foreground)]">
                      {row.assignee?.name ?? (row.assignee_id ? `#${row.assignee_id}` : "Chưa phân công")}
                    </td>
                    <td className="px-5 py-3 text-right text-xs text-[var(--app-muted-foreground)]">
                      {new Date(row.created_at).toLocaleString("vi-VN")}
                    </td>
                    <td className="px-5 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => setSelectedId(row.id)}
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

      {selectedId !== null ? (
        <ReconciliationDetailDialog
          key={`${tenantId}-${selectedId}`}
          reconciliationId={selectedId}
          tenantId={tenantId}
          canUpdate={canUpdate}
          canWrite={canWrite}
          canManageStaff={canManageStaff}
          onClose={() => setSelectedId(null)}
          onUpdated={() => void query.refetch()}
        />
      ) : null}
    </div>
  );
}
