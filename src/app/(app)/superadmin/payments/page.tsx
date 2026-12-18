"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Eye, QrCode, RefreshCw } from "lucide-react";
import api from "@/lib/api";
import { unwrapData } from "@/lib/apiEnvelope";
import {
  isApiUnavailable,
  useSuperAdminList,
  useSuperAdminSingleton,
} from "@/lib/superadmin/api";
import { PERMISSIONS, superadminEndpoint } from "@/lib/superadmin/contract";
import { useSuperAdminAccess } from "@/components/superadmin/SuperAdminAccess";
import {
  AccessDeniedBlock,
  ApiUnavailableBlock,
  EmptyBlock,
  ErrorBlock,
  LoadingBlock,
  Modal,
  Notice,
  PageHeader,
  Panel,
  ResourceTable,
  SA_BTN_SECONDARY,
  SA_FOCUS,
  SA_INPUT,
  SA_LABEL,
  SA_MUTED,
  SA_SELECT,
  SaPagination,
  StatusBadge,
  type ResourceColumn,
} from "@/components/superadmin/ui";
import { formatMoney } from "@/lib/format";
import { cn } from "@/lib/utils";

type PaymentConnection = {
  connected?: boolean;
  bank_name?: string | null;
  account_last_four?: string | null;
  balances_checked_at?: string | null;
  environment?: string | null;
};

type ReconciliationIssue = {
  issue?: string | null;
  source?: string | null;
  status?: string | null;
  expected_dong?: number | null;
  received_dong?: number | null;
  created_at?: string | null;
};

type WebhookFailureSample = {
  id?: string | number;
  status?: string | null;
  response_code?: number | null;
  created_at?: string | null;
};

type PaymentStats = {
  bank_payments_total?: number | null;
  bank_payments_paid?: number | null;
  bank_payments_amount_dong?: number | null;
  sandbox_payment_events?: number | null;
  real_payment_events?: number | null;
  reconciliations_open?: number | null;
  reconciliations_resolved?: number | null;
  reconciliation_issues?: ReconciliationIssue[] | null;
  webhook_failures?: number | null;
  webhook_failure_samples?: WebhookFailureSample[] | null;
};

type TenantPaymentRow = {
  tenant?: { id?: string; name?: string | null; status?: string | null } | null;
  available?: boolean;
  error?: string | null;
  connection?: PaymentConnection | null;
  stats?: PaymentStats | null;
  generated_at?: string | null;
};

type PaymentOverview = {
  generated_at?: string | null;
  partial?: boolean;
  tenants?: TenantPaymentRow[] | null;
};

type UnmatchedPaymentRow = {
  id: number;
  source?: string | null;
  transaction_id?: string | null;
  transfer_type?: string | null;
  issue?: string | null;
  transfer_code?: string | null;
  expected_dong?: number | null;
  received_dong?: number | null;
  account_matches_shop?: boolean | null;
  received_account_last4?: string | null;
  status?: string | null;
  created_at?: string | null;
};

const UNMATCHED_ISSUE_LABEL: Record<string, string> = {
  duplicate: "Giao dịch trùng",
  late: "Thanh toán muộn",
  underpaid: "Thiếu tiền",
  overpaid: "Thừa tiền",
  unmatched_reference: "Sai mã/tài khoản",
  order_not_pending: "Đơn không còn chờ thanh toán",
};

const UNMATCHED_STATUS_LABEL: Record<string, string> = {
  open: "Đang mở",
  resolved: "Đã xử lý",
  dismissed: "Đã bỏ qua",
};

const dateTime = (value?: string | null): string => {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleString("vi-VN", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
};

const connectionState = (row: TenantPaymentRow): "connected" | "disconnected" | "error" => {
  if (row.available === false) return "error";
  return row.connection?.connected ? "connected" : "disconnected";
};

function TenantPaymentDetailBody({ row }: { row: TenantPaymentRow }) {
  const stats = row.stats ?? {};
  const connection = row.connection ?? {};
  const issues = stats.reconciliation_issues ?? [];
  const failures = stats.webhook_failure_samples ?? [];
  return (
    <div className="space-y-4">
      {row.available === false ? (
        <Notice tone="danger" title="Không đọc được dữ liệu cửa hàng">
          {row.error || "Schema cửa hàng chưa sẵn sàng hoặc lỗi truy vấn."}
        </Notice>
      ) : null}

      <Panel title="Kết nối Bank Hub" className="bg-[var(--sa-panel-raised)]">
        <dl className="grid gap-2 text-sm sm:grid-cols-2">
          <div className="flex justify-between gap-2">
            <dt className={SA_MUTED}>Trạng thái</dt>
            <dd><StatusBadge status={connectionState(row)} /></dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className={SA_MUTED}>Ngân hàng</dt>
            <dd>{connection.bank_name || "—"}</dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className={SA_MUTED}>Tài khoản (4 số cuối)</dt>
            <dd className="font-mono">{connection.account_last_four ? `••••${connection.account_last_four}` : "—"}</dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className={SA_MUTED}>Môi trường</dt>
            <dd>{connection.environment || "sandbox"}</dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className={SA_MUTED}>Kiểm tra số dư gần nhất</dt>
            <dd>{dateTime(connection.balances_checked_at)}</dd>
          </div>
        </dl>
        <p className={cn("mt-2 text-xs", SA_MUTED)}>Không hiển thị secret đầy đủ hay số tài khoản đầy đủ; backend chỉ trả 4 số cuối.</p>
      </Panel>

      <dl className="grid gap-2 text-sm sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-lg bg-[var(--sa-panel-raised)] px-3 py-2">
          <dt className={cn("text-xs", SA_MUTED)}>Giao dịch Bank Hub</dt>
          <dd className="mt-0.5 font-semibold tabular-nums">
            {stats.bank_payments_total ?? 0} (đã trả {stats.bank_payments_paid ?? 0})
          </dd>
        </div>
        <div className="rounded-lg bg-[var(--sa-panel-raised)] px-3 py-2">
          <dt className={cn("text-xs", SA_MUTED)}>Tổng tiền đơn đã trả</dt>
          <dd className="mt-0.5 font-semibold tabular-nums">{formatMoney(stats.bank_payments_amount_dong ?? 0)}</dd>
        </div>
        <div className="rounded-lg bg-[var(--sa-panel-raised)] px-3 py-2">
          <dt className={cn("text-xs", SA_MUTED)}>Sự kiện thanh toán</dt>
          <dd className="mt-0.5 text-xs">
            Sandbox: {stats.sandbox_payment_events ?? 0} · Thật: {stats.real_payment_events ?? 0}
          </dd>
        </div>
        <div className="rounded-lg bg-[var(--sa-panel-raised)] px-3 py-2">
          <dt className={cn("text-xs", SA_MUTED)}>Webhook lỗi</dt>
          <dd className="mt-0.5 font-semibold tabular-nums">{stats.webhook_failures ?? 0}</dd>
        </div>
      </dl>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Đối soát mở" description={`${stats.reconciliations_open ?? 0} mở · ${stats.reconciliations_resolved ?? 0} đã xử lý`}>
          {issues.length === 0 ? (
            <EmptyBlock>Không có vấn đề đối soát.</EmptyBlock>
          ) : (
            <ul className="space-y-2">
              {issues.map((issue, index) => (
                <li key={index} className="rounded-lg border border-[var(--sa-border)] bg-[var(--sa-panel-raised)] px-3 py-2 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge status={issue.status || "pending"} />
                    <span className="font-medium">{issue.issue || "Vấn đề"}</span>
                    {issue.source ? <span className={SA_MUTED}>Nguồn: {issue.source}</span> : null}
                  </div>
                  <p className={cn("mt-1", SA_MUTED)}>
                    Mong đợi: {formatMoney(issue.expected_dong ?? 0)} · Nhận: {formatMoney(issue.received_dong ?? 0)} · {dateTime(issue.created_at)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel title="Mẫu webhook lỗi">
          {failures.length === 0 ? (
            <EmptyBlock>Không có webhook lỗi.</EmptyBlock>
          ) : (
            <ul className="space-y-2">
              {failures.map((failure, index) => (
                <li key={failure.id ?? index} className="rounded-lg border border-[var(--sa-border)] bg-[var(--sa-panel-raised)] px-3 py-2 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge status="failed" label={failure.status || "failed"} />
                    <span>HTTP {failure.response_code ?? "—"}</span>
                    <span className={SA_MUTED}>{dateTime(failure.created_at)}</span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  );
}

export default function SuperAdminPaymentsPage() {
  const access = useSuperAdminAccess();
  const canView = access.can(PERMISSIONS.paymentsView);

  const query = useSuperAdminSingleton<PaymentOverview>("payment-monitoring", undefined, canView);
  const tenantsData = query.data?.tenants;

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  const rows = useMemo(() => {
    const allRows = tenantsData ?? [];
    const needle = search.trim().toLowerCase();
    return allRows.filter((row) => {
      const label = `${row.tenant?.id || ""} ${row.tenant?.name || ""}`.toLowerCase();
      if (needle && !label.includes(needle)) return false;
      if (statusFilter && connectionState(row) !== statusFilter) return false;
      return true;
    });
  }, [tenantsData, search, statusFilter]);

  const [detailTarget, setDetailTarget] = useState<TenantPaymentRow | null>(null);
  const detailQuery = useQuery({
    queryKey: ["superadmin", "payment-monitoring", "detail", String(detailTarget?.tenant?.id ?? "")],
    queryFn: async () =>
      unwrapData<TenantPaymentRow | null>(
        (await api.get(superadminEndpoint("payment-monitoring", detailTarget?.tenant?.id ?? ""))).data,
      ) ?? null,
    enabled: Boolean(detailTarget?.tenant?.id),
  });

  const [unmatchedStatus, setUnmatchedStatus] = useState("open");
  const [unmatchedIssue, setUnmatchedIssue] = useState("");
  const [unmatchedPage, setUnmatchedPage] = useState(1);
  const unmatchedParams: Record<string, string | number> = {
    status: unmatchedStatus,
    page: unmatchedPage,
  };
  if (unmatchedIssue) unmatchedParams.issue = unmatchedIssue;
  const unmatched = useSuperAdminList<UnmatchedPaymentRow>(
    "payments/unmatched",
    unmatchedParams,
    canView,
  );

  const unmatchedColumns: ResourceColumn<UnmatchedPaymentRow>[] = [
    {
      key: "issue",
      header: "Vấn đề",
      render: (row) => (
        <div>
          <p className="font-medium">{row.issue ? UNMATCHED_ISSUE_LABEL[row.issue] ?? row.issue : "—"}</p>
          <p className={cn("mt-0.5 text-xs", SA_MUTED)}>{row.source || "—"}</p>
        </div>
      ),
    },
    {
      key: "transaction",
      header: "Mã giao dịch",
      render: (row) => (
        <div className="font-mono text-xs">
          <p>{row.transaction_id || row.transfer_code || "—"}</p>
          {row.transfer_type ? <p className={cn("mt-0.5", SA_MUTED)}>{row.transfer_type}</p> : null}
        </div>
      ),
    },
    {
      key: "amounts",
      header: "Dự kiến / Thực nhận",
      render: (row) => (
        <div className="text-xs tabular-nums">
          <p>{row.expected_dong === null || row.expected_dong === undefined ? "—" : formatMoney(row.expected_dong)}</p>
          <p className="font-semibold">
            {row.received_dong === null || row.received_dong === undefined ? "—" : formatMoney(row.received_dong)}
          </p>
        </div>
      ),
    },
    {
      key: "account",
      header: "Tài khoản",
      render: (row) =>
        row.account_matches_shop === false
          ? `Không khớp${row.received_account_last4 ? ` (…${row.received_account_last4})` : ""}`
          : row.account_matches_shop === true
            ? "Khớp"
            : "—",
    },
    {
      key: "status",
      header: "Trạng thái",
      render: (row) => (
        <StatusBadge
          status={row.status || "open"}
          label={row.status ? UNMATCHED_STATUS_LABEL[row.status] ?? row.status : undefined}
        />
      ),
    },
    {
      key: "created_at",
      header: "Thời điểm",
      render: (row) => <span className="text-xs">{dateTime(row.created_at)}</span>,
    },
  ];

  if (!canView) {
    return (
      <div className="space-y-4">
        <PageHeader eyebrow="Gói cước & thanh toán" title="Giám sát thanh toán cửa hàng" />
        <AccessDeniedBlock message="Bạn không có quyền xem giám sát thanh toán (operations.view)." />
      </div>
    );
  }

  const columns: ResourceColumn<TenantPaymentRow>[] = [
    {
      key: "tenant",
      header: "Cửa hàng",
      render: (row) => {
        const id = row.tenant?.id ? String(row.tenant.id) : "";
        return (
          <div>
            {id ? (
              <Link
                href={`/superadmin/tenants/${encodeURIComponent(id)}`}
                className={cn("font-semibold text-[var(--sa-accent)] hover:underline", SA_FOCUS)}
              >
                {row.tenant?.name?.trim() || id}
              </Link>
            ) : (
              <p className="font-semibold">{row.tenant?.name || "—"}</p>
            )}
            <div className="mt-0.5 flex flex-wrap items-center gap-2">
              {row.tenant?.status ? <StatusBadge status={row.tenant.status} /> : null}
              {id ? <span className={cn("font-mono text-xs", SA_MUTED)}>{id}</span> : null}
            </div>
          </div>
        );
      },
    },
    {
      key: "connection",
      header: "Kết nối Bank Hub",
      render: (row) => {
        if (row.available === false) {
          return <span className="text-xs text-[var(--sa-danger)]">{row.error || "Lỗi đọc dữ liệu"}</span>;
        }
        const conn = row.connection ?? {};
        return (
          <div className="text-xs">
            <StatusBadge status={connectionState(row)} />
            <p className={cn("mt-1", SA_MUTED)}>
              {conn.bank_name || "Chưa rõ ngân hàng"}
              {conn.account_last_four ? ` ••••${conn.account_last_four}` : ""}
            </p>
          </div>
        );
      },
    },
    {
      key: "payments",
      header: "Đơn thanh toán",
      render: (row) => {
        const stats = row.stats ?? {};
        return (
          <div className="text-xs tabular-nums">
            <p>
              {stats.bank_payments_total ?? 0} tổng / {stats.bank_payments_paid ?? 0} đã trả
            </p>
            <p className={SA_MUTED}>{formatMoney(stats.bank_payments_amount_dong ?? 0)}</p>
          </div>
        );
      },
    },
    {
      key: "events",
      header: "Sự kiện / Webhook",
      render: (row) => {
        const stats = row.stats ?? {};
        return (
          <div className="text-xs">
            <p>Sandbox: {stats.sandbox_payment_events ?? 0} · Thật: {stats.real_payment_events ?? 0}</p>
            <p className={cn("mt-0.5", (stats.webhook_failures ?? 0) > 0 ? "text-[var(--sa-danger)]" : SA_MUTED)}>
              Webhook lỗi: {stats.webhook_failures ?? 0}
            </p>
          </div>
        );
      },
    },
    {
      key: "reconciliation",
      header: "Đối soát",
      render: (row) => {
        const stats = row.stats ?? {};
        return (
          <div className="text-xs tabular-nums">
            <p>Mở: {stats.reconciliations_open ?? 0}</p>
            <p className={SA_MUTED}>Đã xử lý: {stats.reconciliations_resolved ?? 0}</p>
          </div>
        );
      },
    },
    {
      key: "actions",
      header: "Thao tác",
      headerClassName: "text-right",
      className: "text-right",
      render: (row) => (
        <button
          type="button"
          onClick={() => setDetailTarget(row)}
          disabled={!row.tenant?.id}
          className={cn(SA_BTN_SECONDARY, "min-h-9 px-2.5 text-xs", SA_FOCUS)}
        >
          <Eye className="h-3.5 w-3.5" aria-hidden="true" /> Chi tiết
        </button>
      ),
    },
  ];

  return (
    <div className="space-y-4 sm:space-y-6">
      <PageHeader
        eyebrow="Gói cước & thanh toán"
        title="Giám sát VietQR/SePay của cửa hàng"
        description="Theo dõi kết nối Bank Hub không lộ secret, số liệu giao dịch sandbox/thật, lỗi webhook và đối soát mở. Không trả secret, không sửa tài khoản nhận tiền, không cộng tiền đơn vào phí SaaS."
        actions={
          <button type="button" onClick={() => void query.refetch()} disabled={query.isFetching} className={cn(SA_BTN_SECONDARY, SA_FOCUS)}>
            <RefreshCw className={cn("h-4 w-4", query.isFetching && "motion-safe:animate-spin")} aria-hidden="true" /> Làm mới
          </button>
        }
      />

      <Notice tone="muted">
        Nền tảng không giữ tiền đơn hàng: khách chuyển khoản vào tài khoản ngân hàng của cửa hàng. Payload thanh toán/webhook được backend che thông tin nhạy cảm; cổng Super Admin chỉ xem.
      </Notice>

      {query.data?.partial ? (
        <Notice tone="warning" title="Một số cửa hàng không đọc được dữ liệu">
          Một phần cửa hàng không trả được số liệu thanh toán; các dòng đó hiển thị lỗi riêng và không bị bịa số.
        </Notice>
      ) : null}

      <Panel title="Bộ lọc kết nối thanh toán">
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <label htmlFor="payment-search" className={SA_LABEL}>Tìm cửa hàng</label>
            <input
              id="payment-search"
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Tên hoặc mã cửa hàng…"
              className={cn(SA_INPUT, "mt-1.5", SA_FOCUS)}
            />
          </div>
          <div>
            <label htmlFor="payment-status" className={SA_LABEL}>Trạng thái kết nối</label>
            <select
              id="payment-status"
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
              className={cn(SA_SELECT, "mt-1.5", SA_FOCUS)}
            >
              <option value="">Tất cả</option>
              <option value="connected">Đã kết nối</option>
              <option value="disconnected">Chưa kết nối</option>
              <option value="error">Lỗi đọc dữ liệu</option>
            </select>
          </div>
        </div>
      </Panel>

      {query.data?.generated_at ? (
        <p className={cn("text-xs", SA_MUTED)}>Tổng hợp lúc: {dateTime(query.data.generated_at)}</p>
      ) : null}

      {query.isLoading ? (
        <LoadingBlock label="Đang tải giám sát thanh toán…" />
      ) : query.isError ? (
        isApiUnavailable(query.error) ? (
          <ApiUnavailableBlock endpoint="GET /superadmin/payment-monitoring" onRetry={() => void query.refetch()} retrying={query.isFetching} />
        ) : (
          <ErrorBlock error={query.error} title="Không tải được giám sát thanh toán" onRetry={() => void query.refetch()} retrying={query.isFetching} />
        )
      ) : (
        <ResourceTable
          label="Danh sách kết nối thanh toán cửa hàng"
          rows={rows}
          columns={columns}
          rowKey={(row) => String(row.tenant?.id ?? "")}
          loading={false}
          error={null}
          isFetching={query.isFetching}
          onRetry={() => void query.refetch()}
          itemLabel="cửa hàng"
          emptyMessage="Chưa có dữ liệu kết nối thanh toán."
          minWidth={1120}
        />
      )}

      <Panel
        title="Giao dịch chưa khớp (toàn nền tảng)"
        description="Hàng đợi giao dịch chưa gắn cửa hàng, chỉ người có quyền vận hành xem. Dữ liệu đã che thông tin tài khoản nhạy cảm."
        className="bg-[var(--sa-panel-raised)]"
      >
        <div className="mb-3 grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="unmatched-status" className={SA_LABEL}>Trạng thái</label>
            <select
              id="unmatched-status"
              value={unmatchedStatus}
              onChange={(event) => {
                setUnmatchedStatus(event.target.value);
                setUnmatchedPage(1);
              }}
              className={cn(SA_SELECT, "mt-1.5", SA_FOCUS)}
            >
              <option value="open">Đang mở</option>
              <option value="resolved">Đã xử lý</option>
              <option value="dismissed">Đã bỏ qua</option>
            </select>
          </div>
          <div>
            <label htmlFor="unmatched-issue" className={SA_LABEL}>Loại vấn đề</label>
            <select
              id="unmatched-issue"
              value={unmatchedIssue}
              onChange={(event) => {
                setUnmatchedIssue(event.target.value);
                setUnmatchedPage(1);
              }}
              className={cn(SA_SELECT, "mt-1.5", SA_FOCUS)}
            >
              <option value="">Tất cả</option>
              {Object.entries(UNMATCHED_ISSUE_LABEL).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </div>
        </div>

        {unmatched.isLoading ? (
          <LoadingBlock label="Đang tải giao dịch chưa khớp…" />
        ) : unmatched.isError ? (
          isApiUnavailable(unmatched.error) ? (
            <ApiUnavailableBlock
              endpoint="GET /superadmin/payments/unmatched"
              onRetry={() => void unmatched.refetch()}
              retrying={unmatched.isFetching}
            />
          ) : (
            <ErrorBlock
              error={unmatched.error}
              title="Không tải được giao dịch chưa khớp"
              onRetry={() => void unmatched.refetch()}
              retrying={unmatched.isFetching}
            />
          )
        ) : (
          <div className="overflow-hidden rounded-xl border border-[var(--sa-border)]">
            <ResourceTable
              label="Danh sách giao dịch chưa khớp"
              rows={unmatched.rows}
              columns={unmatchedColumns}
              rowKey={(row) => String(row.id)}
              loading={false}
              error={null}
              isFetching={unmatched.isFetching}
              onRetry={() => void unmatched.refetch()}
              itemLabel="giao dịch"
              emptyMessage="Không có giao dịch chưa khớp."
              minWidth={900}
            />
            {unmatched.pageInfo ? (
              <SaPagination
                page={unmatched.pageInfo.page}
                lastPage={unmatched.pageInfo.lastPage}
                total={unmatched.pageInfo.total}
                perPage={unmatched.pageInfo.perPage}
                itemLabel="giao dịch"
                busy={unmatched.isFetching}
                onPageChange={setUnmatchedPage}
              />
            ) : null}
          </div>
        )}
      </Panel>

      {detailTarget ? (
        <Modal
          title={`Thanh toán cửa hàng: ${detailTarget.tenant?.name || detailTarget.tenant?.id || "—"}`}
          description="Chi tiết kết nối, số liệu giao dịch và đối soát (payload đã che dữ liệu nhạy cảm)."
          onClose={() => setDetailTarget(null)}
          wide
        >
          {detailQuery.isLoading ? (
            <LoadingBlock label="Đang tải chi tiết thanh toán…" />
          ) : detailQuery.isError ? (
            isApiUnavailable(detailQuery.error) ? (
              <ApiUnavailableBlock
                endpoint={`GET /superadmin/payment-monitoring/${detailTarget.tenant?.id}`}
                onRetry={() => void detailQuery.refetch()}
                retrying={detailQuery.isFetching}
              />
            ) : (
              <ErrorBlock error={detailQuery.error} onRetry={() => void detailQuery.refetch()} retrying={detailQuery.isFetching} />
            )
          ) : !detailQuery.data ? (
            <EmptyBlock>Không có dữ liệu chi tiết.</EmptyBlock>
          ) : (
            <TenantPaymentDetailBody row={detailQuery.data} />
          )}
        </Modal>
      ) : null}

      <p className={cn("flex items-center gap-2 text-xs", SA_MUTED)}>
        <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
        Dữ liệu kết nối hiển thị theo từng cửa hàng; không có tài khoản nhận tiền chỉnh sửa ở cổng Super Admin.
      </p>
    </div>
  );
}
