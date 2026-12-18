"use client";

import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Download, RefreshCw } from "lucide-react";
import { EmptyState, PageHeader, SectionCard } from "@/components/admin/AdminUI";
import { useAdminAccess } from "@/components/admin/AdminAccessProvider";
import api from "@/lib/api";
import { unwrapData } from "@/lib/apiEnvelope";
import { formatDateTime, formatMoney } from "@/lib/format";

type PaymentReportSummary = {
  real_receipt_dong: number;
  cod_remitted_dong: number;
  bank_received_dong: number;
  refunded_dong: number;
  awaiting_cod_dong: number;
  sandbox_received_dong: number;
  sandbox_refunded_dong: number;
  sandbox_excluded_from_real: boolean;
  counts: {
    real_receipt: number;
    refunded: number;
    awaiting_cod: number;
    sandbox_received: number;
    sandbox_refunded: number;
  };
};

type PaymentReportRow = {
  category: string;
  source: string;
  occurred_at: string | null;
  order_id: number;
  order_number: string;
  payment_method: string;
  financial_status: string;
  amount_dong: number;
  reference: string | null;
  is_sandbox: boolean;
};

type PaymentReport = {
  filters: {
    from: string | null;
    to: string | null;
    method: string | null;
    status: string | null;
  };
  summary: PaymentReportSummary;
  rows: PaymentReportRow[];
};

const CATEGORY_LABEL: Record<string, string> = {
  real_receipt: "Tiền thực",
  refunded: "Hoàn tiền",
  awaiting_cod: "COD chờ về",
  sandbox: "Sandbox",
};

const SOURCE_LABEL: Record<string, string> = {
  cod_remittance: "COD đã nộp",
  cod_collection: "COD đã thu",
  bank_ipn: "Bank Hub IPN",
  sandbox_ipn: "Bank Hub sandbox IPN",
  order_refund: "Hoàn tiền đơn",
  sandbox_refund: "Hoàn tiền sandbox",
};

const METHOD_LABEL: Record<string, string> = {
  cod: "COD",
  banking: "Chuyển khoản",
  vnpay: "VNPAY",
};

const STATUS_LABEL: Record<string, string> = {
  pending: "Chờ thanh toán",
  paid: "Đã thanh toán",
  refunded: "Đã hoàn tiền",
};

const categoryTone = (row: PaymentReportRow): string => {
  if (row.category === "sandbox" || row.is_sandbox) return "bg-[var(--app-muted)] text-[var(--app-muted-foreground)]";
  if (row.category === "refunded") return "bg-[var(--app-danger-bg)] text-[var(--app-danger)]";
  if (row.category === "awaiting_cod") return "bg-[var(--app-warning-bg)] text-[var(--app-warning)]";
  return "bg-[var(--app-success-bg)] text-[var(--app-success)]";
};

const errorMessage = (error: unknown, fallback: string): string => {
  const data = (error as { response?: { data?: { message?: string } } } | null)?.response?.data;
  return typeof data?.message === "string" && data.message.trim() ? data.message : fallback;
};

const selectClass =
  "w-full rounded-lg border border-[var(--app-border)] bg-[var(--app-card)] px-3 py-2 text-sm text-[var(--app-card-foreground)]";

export default function AdminPaymentReportPage() {
  const { role, loading, tenantId } = useAdminAccess();
  const isOwnerOrAdmin = role === "owner" || role === "admin";

  if (!loading && !isOwnerOrAdmin) {
    return (
      <div className="space-y-5">
        <PageHeader title="Báo cáo thanh toán" description="Chỉ chủ cửa hàng và quản trị viên có quyền xem báo cáo thanh toán." />
      </div>
    );
  }

  if (!tenantId) {
    return (
      <div className="space-y-5">
        <PageHeader title="Báo cáo thanh toán" description="Chưa chọn cửa hàng." />
      </div>
    );
  }

  return <PaymentReportTenantScope key={tenantId} tenantId={tenantId} />;
}

function PaymentReportTenantScope({ tenantId }: { tenantId: string }) {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [method, setMethod] = useState("");
  const [status, setStatus] = useState("");
  const [exportError, setExportError] = useState<string | null>(null);

  const params: Record<string, string> = {};
  if (from) params.from = from;
  if (to) params.to = to;
  if (method) params.method = method;
  if (status) params.status = status;

  const query = useQuery({
    queryKey: ["admin", "payment-report", tenantId, params],
    queryFn: async ({ signal }) =>
      unwrapData<PaymentReport | null>(
        (
          await api.get("/admin/payment-report", {
            params,
            signal,
            headers: { "X-Tenant-Id": tenantId },
          })
        ).data,
      ) ?? null,
    retry: false,
  });

  const exportMutation = useMutation({
    mutationFn: async () => {
      const response = await api.get("/admin/payment-report/export", {
        params,
        headers: { "X-Tenant-Id": tenantId },
        responseType: "blob",
      });
      const blob = new Blob([response.data], { type: "text/csv;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      try {
        const anchor = document.createElement("a");
        anchor.href = url;
        anchor.download = "payment-report.csv";
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
      } finally {
        URL.revokeObjectURL(url);
      }
    },
    onSuccess: () => setExportError(null),
    onError: (error) => setExportError(errorMessage(error, "Không thể xuất CSV báo cáo thanh toán.")),
  });

  const report = query.data ?? null;
  const summary = report?.summary;
  const rows = report?.rows ?? [];
  const hasFilters = Boolean(from || to || method || status);

  const resetFilters = () => {
    setFrom("");
    setTo("");
    setMethod("");
    setStatus("");
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Báo cáo thanh toán"
        description="Tách riêng tiền thực, sandbox, hoàn tiền và COD chờ về. Sandbox không bao giờ cộng vào tiền thực nhận."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void query.refetch()}
              className="flex items-center gap-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-card)] px-4 py-2 text-sm font-semibold text-[var(--app-card-foreground)] shadow-sm transition-colors hover:bg-[var(--app-muted)]"
            >
              <RefreshCw className={`h-4 w-4 ${query.isFetching ? "animate-spin text-[var(--app-accent-foreground)]" : ""}`} aria-hidden="true" />
              Làm mới
            </button>
            <button
              type="button"
              onClick={() => exportMutation.mutate()}
              disabled={exportMutation.isPending}
              className="flex items-center gap-2 rounded-xl bg-[var(--app-primary)] px-4 py-2 text-sm font-semibold text-[var(--app-primary-foreground)] hover:bg-[var(--app-primary-hover)] disabled:opacity-50"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              {exportMutation.isPending ? "Đang xuất CSV…" : "Xuất CSV"}
            </button>
          </div>
        }
      />

      <SectionCard title="Bộ lọc báo cáo" description="Lọc theo khoảng ngày, phương thức và trạng thái thanh toán của đơn.">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label htmlFor="report-from" className="block text-xs font-semibold text-[var(--app-card-foreground)]">Từ ngày</label>
            <input
              id="report-from"
              type="date"
              value={from}
              onChange={(event) => setFrom(event.target.value)}
              className={`mt-1 ${selectClass}`}
            />
          </div>
          <div>
            <label htmlFor="report-to" className="block text-xs font-semibold text-[var(--app-card-foreground)]">Đến ngày</label>
            <input
              id="report-to"
              type="date"
              value={to}
              onChange={(event) => setTo(event.target.value)}
              className={`mt-1 ${selectClass}`}
            />
          </div>
          <div>
            <label htmlFor="report-method" className="block text-xs font-semibold text-[var(--app-card-foreground)]">Phương thức</label>
            <select
              id="report-method"
              value={method}
              onChange={(event) => setMethod(event.target.value)}
              className={`mt-1 ${selectClass}`}
            >
              <option value="">Tất cả</option>
              {Object.entries(METHOD_LABEL).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="report-status" className="block text-xs font-semibold text-[var(--app-card-foreground)]">Trạng thái đơn</label>
            <select
              id="report-status"
              value={status}
              onChange={(event) => setStatus(event.target.value)}
              className={`mt-1 ${selectClass}`}
            >
              <option value="">Tất cả</option>
              {Object.entries(STATUS_LABEL).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </div>
        </div>
        {hasFilters ? (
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
        {exportError ? <p role="alert" className="mt-3 text-sm text-[var(--app-danger)]">{exportError}</p> : null}
      </SectionCard>

      {query.isLoading ? (
        <p role="status" className="text-sm text-[var(--app-muted-foreground)]">Đang tải báo cáo…</p>
      ) : query.isError ? (
        <div role="alert" className="rounded-xl border border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] px-4 py-3 text-sm text-[var(--app-danger)]">
          <p className="font-semibold">Không tải được báo cáo thanh toán.</p>
          <p className="mt-1">{errorMessage(query.error, "Lỗi kết nối hoặc bạn không có quyền xem báo cáo này.")}</p>
          <button
            type="button"
            onClick={() => void query.refetch()}
            className="mt-2 rounded-lg border border-[var(--app-danger-border)] bg-[var(--app-card)] px-3 py-1.5 text-xs font-semibold text-[var(--app-danger)]"
          >
            Thử lại
          </button>
        </div>
      ) : !report || !summary ? (
        <p className="text-sm text-[var(--app-muted-foreground)]">Không có dữ liệu báo cáo.</p>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <SectionCard title="Tiền thực nhận" description={`${summary.counts.real_receipt} giao dịch`}>
              <p className="text-2xl font-semibold tabular-nums text-[var(--app-card-foreground)]">
                {formatMoney(summary.real_receipt_dong)}
              </p>
              <p className="mt-1 text-xs text-[var(--app-muted-foreground)]">
                Ngân hàng: {formatMoney(summary.bank_received_dong)} · COD đã nộp: {formatMoney(summary.cod_remitted_dong)}
              </p>
            </SectionCard>
            <SectionCard title="COD chờ về" description={`${summary.counts.awaiting_cod} giao dịch đã thu chưa nộp`}>
              <p className="text-2xl font-semibold tabular-nums text-[var(--app-warning)]">
                {formatMoney(summary.awaiting_cod_dong)}
              </p>
              <p className="mt-1 text-xs text-[var(--app-muted-foreground)]">Chưa tính vào tiền thực nhận.</p>
            </SectionCard>
            <SectionCard title="Đã hoàn tiền" description={`${summary.counts.refunded} giao dịch hoàn thực`}>
              <p className="text-2xl font-semibold tabular-nums text-[var(--app-danger)]">
                {formatMoney(summary.refunded_dong)}
              </p>
              <p className="mt-1 text-xs text-[var(--app-muted-foreground)]">Tách khỏi tiền thực nhận.</p>
            </SectionCard>
            <SectionCard title="Sandbox (không tính tiền thực)" description={`${summary.counts.sandbox_received} nhận · ${summary.counts.sandbox_refunded} hoàn`}>
              <p className="text-2xl font-semibold tabular-nums text-[var(--app-card-foreground)]">
                {formatMoney(summary.sandbox_received_dong)}
              </p>
              <p className="mt-1 text-xs text-[var(--app-muted-foreground)]">
                Hoàn sandbox: {formatMoney(summary.sandbox_refunded_dong)} · Không cộng vào tiền thực.
              </p>
            </SectionCard>
          </div>

          <SectionCard
            title="Chi tiết giao dịch"
            description={`${rows.length.toLocaleString("vi-VN")} dòng theo bộ lọc hiện tại`}
          >
            {rows.length === 0 ? (
              <EmptyState
                icon={Download}
                title="Không có giao dịch"
                description={hasFilters ? "Không có giao dịch khớp bộ lọc hiện tại." : "Chưa có giao dịch thanh toán nào."}
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-[var(--app-border)] bg-[var(--app-muted)] text-[11px] uppercase tracking-wide text-[var(--app-muted-foreground)]">
                    <tr>
                      <th className="px-5 py-3 font-semibold">Nhóm</th>
                      <th className="px-5 py-3 font-semibold">Nguồn</th>
                      <th className="px-5 py-3 font-semibold">Đơn</th>
                      <th className="px-5 py-3 font-semibold">Phương thức</th>
                      <th className="px-5 py-3 font-semibold">Trạng thái đơn</th>
                      <th className="px-5 py-3 text-right font-semibold">Số tiền</th>
                      <th className="px-5 py-3 font-semibold">Mã tham chiếu</th>
                      <th className="px-5 py-3 text-right font-semibold">Thời điểm</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--app-border)]">
                    {rows.map((row, index) => (
                      <tr key={`${row.category}-${row.order_id}-${row.reference ?? index}`} className="hover:bg-[var(--app-muted)]">
                        <td className="px-5 py-3">
                          <span className={`inline-flex rounded-md px-2 py-0.5 text-[11px] font-semibold ${categoryTone(row)}`}>
                            {CATEGORY_LABEL[row.category] ?? row.category}
                          </span>
                        </td>
                        <td className="px-5 py-3 text-[var(--app-muted-foreground)]">
                          {SOURCE_LABEL[row.source] ?? row.source}
                        </td>
                        <td className="px-5 py-3 font-medium text-[var(--app-card-foreground)]">{row.order_number || `#${row.order_id}`}</td>
                        <td className="px-5 py-3 text-[var(--app-muted-foreground)]">
                          {METHOD_LABEL[row.payment_method] ?? row.payment_method}
                        </td>
                        <td className="px-5 py-3 text-[var(--app-muted-foreground)]">
                          {STATUS_LABEL[row.financial_status] ?? row.financial_status}
                        </td>
                        <td className="px-5 py-3 text-right tabular-nums font-semibold text-[var(--app-card-foreground)]">
                          {formatMoney(row.amount_dong)}
                        </td>
                        <td className="px-5 py-3 font-mono text-xs text-[var(--app-muted-foreground)]">{row.reference ?? "—"}</td>
                        <td className="px-5 py-3 text-right text-xs text-[var(--app-muted-foreground)]">
                          {formatDateTime(row.occurred_at)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </SectionCard>
        </>
      )}
    </div>
  );
}
