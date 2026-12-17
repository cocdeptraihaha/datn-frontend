"use client";

import { Suspense, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Eye, RefreshCw } from "lucide-react";
import api from "@/lib/api";
import { unwrapData } from "@/lib/apiEnvelope";
import {
  isApiUnavailable,
  useSuperAdminList,
} from "@/lib/superadmin/api";
import { PERMISSIONS, superadminEndpoint } from "@/lib/superadmin/contract";
import { useSuperAdminAccess } from "@/components/superadmin/SuperAdminAccess";
import BillingOperationsSection from "@/components/superadmin/BillingOperationsSection";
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
  StatusBadge,
  type ResourceColumn,
} from "@/components/superadmin/ui";
import { formatMoney } from "@/lib/format";
import { cn } from "@/lib/utils";

type TransactionRow = {
  id: string | number;
  tenant_id?: string | null;
  platform_invoice_id?: number | null;
  subscription_id?: number | null;
  type?: string | null;
  gateway?: string | null;
  status?: string | null;
  amount?: string | number | null;
  currency?: string | null;
  external_id?: string | null;
  environment?: string | null;
  created_at?: string | null;
};

type TransactionDetail = TransactionRow & { payload?: unknown };

const PER_PAGE = 15;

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

function EnvironmentBadge({ environment }: { environment?: string | null }) {
  const value = (environment || "sandbox").toLowerCase();
  const isSandbox = value.includes("sandbox");
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-medium",
        isSandbox
          ? "border-[color:var(--sa-warning)] text-[var(--sa-warning)]"
          : "border-[color:var(--sa-accent)] text-[var(--sa-accent)]",
      )}
    >
      <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current" />
      {isSandbox ? "Mô phỏng (sandbox)" : "Thật (live)"}
    </span>
  );
}

function TransactionsContent({ initialTenantId, initialInvoiceId }: { initialTenantId: string; initialInvoiceId: string }) {
  const access = useSuperAdminAccess();
  const canView = access.can(PERMISSIONS.transactionsView);

  const [page, setPage] = useState(1);
  const [tenantId, setTenantId] = useState(initialTenantId);
  const [typeFilter, setTypeFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [invoiceId, setInvoiceId] = useState(initialInvoiceId);

  const params = useMemo(() => {
    const next: Record<string, string | number> = { page, per_page: PER_PAGE };
    if (tenantId.trim()) next.tenant_id = tenantId.trim();
    if (typeFilter) next.type = typeFilter;
    if (statusFilter) next.status = statusFilter;
    if (invoiceId.trim()) next.platform_invoice_id = invoiceId.trim();
    return next;
  }, [page, tenantId, typeFilter, statusFilter, invoiceId]);

  const list = useSuperAdminList<TransactionRow>("transactions", params, canView);
  const [detailTarget, setDetailTarget] = useState<TransactionRow | null>(null);
  const detailQuery = useQuery({
    queryKey: ["superadmin", "transactions", "detail", String(detailTarget?.id ?? "")],
    queryFn: async () =>
      unwrapData<TransactionDetail | null>(
        (await api.get(superadminEndpoint("transactions", detailTarget?.id ?? ""))).data,
      ) ?? null,
    enabled: Boolean(detailTarget),
  });

  if (!canView) {
    return (
      <div className="space-y-4">
        <PageHeader eyebrow="Gói cước & thanh toán" title="Giao dịch SaaS" />
        <AccessDeniedBlock message="Bạn không có quyền xem giao dịch SaaS (billing.view)." />
      </div>
    );
  }

  const columns: ResourceColumn<TransactionRow>[] = [
    {
      key: "ref",
      header: "Mã giao dịch",
      render: (row) => (
        <div>
          <p className="break-all font-mono text-xs font-semibold">{row.external_id || `#${row.id}`}</p>
          <p className={cn("mt-0.5 text-xs", SA_MUTED)}>{dateTime(row.created_at)}</p>
        </div>
      ),
    },
    {
      key: "tenant",
      header: "Cửa hàng",
      render: (row) =>
        row.tenant_id ? (
          <Link
            href={`/superadmin/tenants/${encodeURIComponent(row.tenant_id)}`}
            className={cn("font-medium text-[var(--sa-accent)] hover:underline", SA_FOCUS)}
          >
            {row.tenant_id}
          </Link>
        ) : (
          <span className={cn("text-xs", SA_MUTED)}>Chưa gắn cửa hàng</span>
        ),
    },
    {
      key: "invoice",
      header: "Hóa đơn",
      render: (row) =>
        row.platform_invoice_id ? (
          <Link
            href={`/superadmin/invoices?tenant_id=${encodeURIComponent(row.tenant_id || "")}`}
            className={cn("font-mono text-xs text-[var(--sa-accent)] hover:underline", SA_FOCUS)}
          >
            #{row.platform_invoice_id}
          </Link>
        ) : (
          <span className={SA_MUTED}>—</span>
        ),
    },
    {
      key: "type",
      header: "Loại",
      render: (row) => (
        <StatusBadge
          status={row.type === "refund" ? "refunded" : "published"}
          label={row.type === "refund" ? "Hoàn phí" : "Thanh toán"}
        />
      ),
    },
    {
      key: "amount",
      header: "Số tiền",
      headerClassName: "text-right",
      className: "text-right whitespace-nowrap",
      render: (row) => (
        <span className="font-semibold tabular-nums">
          {row.amount !== undefined && row.amount !== null ? formatMoney(row.amount) : "—"}
        </span>
      ),
    },
    {
      key: "gateway",
      header: "Cổng thanh toán",
      render: (row) => <span className="text-xs">{row.gateway || "—"}</span>,
    },
    {
      key: "env",
      header: "Môi trường",
      render: (row) => <EnvironmentBadge environment={row.environment} />,
    },
    {
      key: "status",
      header: "Trạng thái",
      render: (row) => <StatusBadge status={row.status || "pending"} />,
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
        title="Giao dịch SaaS"
        description="Giao dịch thu phí nền tảng (sandbox SePay SaaS), tách rõ loại thanh toán/hoàn phí. Sự kiện lặp hoặc sai thứ tự không ghi nhận tiền hay gia hạn hai lần."
        actions={
          <button type="button" onClick={() => void list.refetch()} disabled={list.isFetching} className={cn(SA_BTN_SECONDARY, SA_FOCUS)}>
            <RefreshCw className={cn("h-4 w-4", list.isFetching && "motion-safe:animate-spin")} aria-hidden="true" /> Làm mới
          </button>
        }
      />

      <Notice tone="muted">
        Không có endpoint gọi cổng thanh toán thật; mọi bản ghi mang `environment=sandbox`. Không suy ra MRR/ARR từ tổng giao dịch.
      </Notice>

      <Panel title="Bộ lọc giao dịch">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label htmlFor="tx-tenant" className={SA_LABEL}>Mã cửa hàng</label>
            <input
              id="tx-tenant"
              value={tenantId}
              onChange={(event) => {
                setTenantId(event.target.value);
                setPage(1);
              }}
              placeholder="shop-a"
              className={cn(SA_INPUT, "mt-1.5 font-mono", SA_FOCUS)}
            />
          </div>
          <div>
            <label htmlFor="tx-type" className={SA_LABEL}>Loại giao dịch</label>
            <select
              id="tx-type"
              value={typeFilter}
              onChange={(event) => {
                setTypeFilter(event.target.value);
                setPage(1);
              }}
              className={cn(SA_SELECT, "mt-1.5", SA_FOCUS)}
            >
              <option value="">Tất cả</option>
              <option value="payment">Thanh toán</option>
              <option value="refund">Hoàn phí</option>
            </select>
          </div>
          <div>
            <label htmlFor="tx-status" className={SA_LABEL}>Trạng thái</label>
            <select
              id="tx-status"
              value={statusFilter}
              onChange={(event) => {
                setStatusFilter(event.target.value);
                setPage(1);
              }}
              className={cn(SA_SELECT, "mt-1.5", SA_FOCUS)}
            >
              <option value="">Tất cả</option>
              <option value="pending">Chờ xử lý</option>
              <option value="succeeded">Thành công</option>
              <option value="failed">Thất bại</option>
            </select>
          </div>
          <div>
            <label htmlFor="tx-invoice" className={SA_LABEL}>Mã hóa đơn nền tảng</label>
            <input
              id="tx-invoice"
              type="number"
              min="1"
              value={invoiceId}
              onChange={(event) => {
                setInvoiceId(event.target.value);
                setPage(1);
              }}
              className={cn(SA_INPUT, "mt-1.5", SA_FOCUS)}
            />
          </div>
        </div>
      </Panel>

      <ResourceTable
        label="Danh sách giao dịch SaaS"
        rows={list.rows}
        columns={columns}
        rowKey={(row) => row.id}
        loading={list.isLoading}
        error={list.isError ? list.error : null}
        isFetching={list.isFetching}
        onRetry={() => void list.refetch()}
        pageInfo={list.pageInfo}
        onPageChange={setPage}
        itemLabel="giao dịch"
        emptyMessage="Không có giao dịch nào phù hợp."
        minWidth={1120}
      />

      <BillingOperationsSection
        canManage={access.can(PERMISSIONS.financeManage)}
        onProcessed={() => void list.refetch()}
      />

      {detailTarget ? (
        <Modal
          title={`Chi tiết giao dịch ${detailTarget.external_id || `#${detailTarget.id}`}`}
          description="Payload đã được backend che thông tin nhạy cảm."
          onClose={() => setDetailTarget(null)}
          wide
        >
          {detailQuery.isLoading ? (
            <LoadingBlock label="Đang tải chi tiết giao dịch…" />
          ) : detailQuery.isError ? (
            isApiUnavailable(detailQuery.error) ? (
              <ApiUnavailableBlock
                endpoint={`GET /superadmin/transactions/${detailTarget.id}`}
                onRetry={() => void detailQuery.refetch()}
                retrying={detailQuery.isFetching}
              />
            ) : (
              <ErrorBlock error={detailQuery.error} onRetry={() => void detailQuery.refetch()} retrying={detailQuery.isFetching} />
            )
          ) : !detailQuery.data ? (
            <EmptyBlock>Không có dữ liệu chi tiết.</EmptyBlock>
          ) : (
            <div className="space-y-4">
              <dl className="grid gap-2 text-sm sm:grid-cols-2">
                <div><dt className={cn("text-xs", SA_MUTED)}>Mã ngoài</dt><dd className="mt-0.5 break-all font-mono text-xs">{detailQuery.data.external_id || "—"}</dd></div>
                <div><dt className={cn("text-xs", SA_MUTED)}>Loại</dt><dd className="mt-0.5">{detailQuery.data.type === "refund" ? "Hoàn phí" : "Thanh toán"}</dd></div>
                <div><dt className={cn("text-xs", SA_MUTED)}>Cửa hàng</dt><dd className="mt-0.5 font-mono text-xs">{detailQuery.data.tenant_id || "—"}</dd></div>
                <div><dt className={cn("text-xs", SA_MUTED)}>Hóa đơn</dt><dd className="mt-0.5 font-mono text-xs">{detailQuery.data.platform_invoice_id ? `#${detailQuery.data.platform_invoice_id}` : "—"}</dd></div>
                <div><dt className={cn("text-xs", SA_MUTED)}>Số tiền</dt><dd className="mt-0.5 font-semibold tabular-nums">{formatMoney(detailQuery.data.amount)}</dd></div>
                <div><dt className={cn("text-xs", SA_MUTED)}>Trạng thái</dt><dd className="mt-0.5"><StatusBadge status={detailQuery.data.status || "pending"} /></dd></div>
                <div><dt className={cn("text-xs", SA_MUTED)}>Môi trường</dt><dd className="mt-0.5"><EnvironmentBadge environment={detailQuery.data.environment} /></dd></div>
                <div><dt className={cn("text-xs", SA_MUTED)}>Tạo lúc</dt><dd className="mt-0.5">{dateTime(detailQuery.data.created_at)}</dd></div>
              </dl>
              {detailQuery.data.payload ? (
                <details className="rounded-lg border border-[var(--sa-border)] bg-[var(--sa-panel-raised)] p-3">
                  <summary className={cn("cursor-pointer text-xs font-medium", SA_FOCUS)}>Payload (đã che dữ liệu nhạy cảm)</summary>
                  <pre className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap break-all text-[11px]">
                    {typeof detailQuery.data.payload === "string"
                      ? detailQuery.data.payload
                      : JSON.stringify(detailQuery.data.payload, null, 2)}
                  </pre>
                </details>
              ) : null}
            </div>
          )}
        </Modal>
      ) : null}
    </div>
  );
}

function TransactionsFallback() {
  return (
    <div className="space-y-4">
      <PageHeader eyebrow="Gói cước & thanh toán" title="Giao dịch SaaS" />
      <LoadingBlock label="Đang tải bộ lọc…" />
    </div>
  );
}

function TransactionsSearchParams() {
  const searchParams = useSearchParams();
  return (
    <TransactionsContent
      initialTenantId={searchParams.get("tenant_id")?.trim() || ""}
      initialInvoiceId={searchParams.get("platform_invoice_id")?.trim() || searchParams.get("invoice_id")?.trim() || ""}
    />
  );
}

export default function SuperAdminTransactionsPage() {
  return (
    <Suspense fallback={<TransactionsFallback />}>
      <TransactionsSearchParams />
    </Suspense>
  );
}
