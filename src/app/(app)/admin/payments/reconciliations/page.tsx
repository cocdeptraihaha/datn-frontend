"use client";

import { useQuery } from "@tanstack/react-query";
import { RefreshCw, TriangleAlert } from "lucide-react";
import { EmptyState, PageHeader, SectionCard } from "@/components/admin/AdminUI";
import { useAdminAccess } from "@/components/admin/AdminAccessProvider";
import api from "@/lib/api";
import { adminPageInfo, type AdminPageInfo } from "@/lib/queries";
import { unwrapList, unwrapMeta } from "@/lib/apiEnvelope";
import { formatMoney } from "@/lib/format";
import { TablePagination } from "@/components/admin/TablePagination";
import { useState } from "react";

type ReconciliationRow = {
  id: number;
  order_id: number | null;
  order_number?: string | null;
  source: string;
  issue: string;
  transaction_id: string | null;
  transfer_code: string | null;
  expected_dong: number | null;
  received_dong: number | null;
  account_matches_shop: boolean | null;
  received_account_last4: string | null;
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

const issueTone = (issue: string) =>
  issue === "overpaid" || issue === "duplicate"
    ? "bg-[var(--app-warning-bg)] text-[var(--app-warning)]"
    : "bg-[var(--app-danger-bg)] text-[var(--app-danger)]";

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

  // Remount per shop so pagination state (and its cached page) can never carry
  // from one store to another.
  return <ReconciliationTenantScope key={tenantId} tenantId={tenantId} />;
}

function ReconciliationTenantScope({ tenantId }: { tenantId: string }) {
  const [page, setPage] = useState(1);

  const query = useQuery({
    // Tenant is part of the key; without it a shop switch would reuse another
    // shop's cached exceptions.
    queryKey: ["admin", "payment-reconciliations", tenantId, page],
    queryFn: async ({ signal }) =>
      (
        await api.get("/admin/payment-reconciliations", {
          params: { page },
          signal,
          headers: { "X-Tenant-Id": tenantId },
        })
      ).data,
    retry: false,
  });

  const rows = unwrapList<ReconciliationRow>(query.data);
  const pageInfo: AdminPageInfo | null = adminPageInfo(query.data);
  const meta = unwrapMeta(query.data);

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

      <SectionCard
        title="Ngoại lệ đang mở"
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
            description="Mọi giao dịch đã khớp. Ngoại lệ mới sẽ xuất hiện tại đây."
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
                  <th className="px-5 py-3 text-right font-semibold">Thời điểm</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--app-border)]">
                {rows.map((row) => (
                  <tr key={row.id} className="hover:bg-[var(--app-muted)]">
                    <td className="px-5 py-3">
                      <span className={`inline-flex rounded-md px-2 py-0.5 text-[11px] font-semibold ${issueTone(row.issue)}`}>
                        {ISSUE_LABEL[row.issue] ?? row.issue}
                      </span>
                    </td>
                    <td className="px-5 py-3 font-medium text-[var(--app-card-foreground)]">
                      {row.order_number ?? (row.order_id ? `#${row.order_id}` : "—")}
                    </td>
                    <td className="px-5 py-3 text-[var(--app-muted-foreground)]">{SOURCE_LABEL[row.source] ?? row.source}</td>
                    <td className="px-5 py-3 text-right tabular-nums text-[var(--app-card-foreground)]">
                      {row.expected_dong === null ? "—" : formatMoney(row.expected_dong)}
                    </td>
                    <td className="px-5 py-3 text-right tabular-nums font-semibold text-[var(--app-card-foreground)]">
                      {row.received_dong === null ? "—" : formatMoney(row.received_dong)}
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
                    <td className="px-5 py-3 text-right text-xs text-[var(--app-muted-foreground)]">
                      {new Date(row.created_at).toLocaleString("vi-VN")}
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
    </div>
  );
}
