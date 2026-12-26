"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Eye, RefreshCw, X } from "lucide-react";
import { useSuperAdminList } from "@/lib/superadmin/api";
import { PERMISSIONS } from "@/lib/superadmin/contract";
import { billingListHref } from "@/lib/superadmin/billingLinks";
import PlatformInvoiceLink from "@/components/superadmin/PlatformInvoiceLink";
import { useSuperAdminAccess } from "@/components/superadmin/SuperAdminAccess";
import BillingOperationsSection from "@/components/superadmin/BillingOperationsSection";
import {
  AccessDeniedBlock,
  LoadingBlock,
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
import EnvironmentBadge from "./EnvironmentBadge";
import TransactionDetailDialog from "./TransactionDetailDialog";
import { transactionDateTime, type TransactionRow } from "./types";

const PER_PAGE = 15;

export default function TransactionsList({
  initialTenantId,
  initialInvoiceId,
  initialTransactionId = "",
  initialReconciliationId = "",
}: {
  initialTenantId: string;
  initialInvoiceId: string;
  initialTransactionId?: string;
  initialReconciliationId?: string;
}) {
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
    if (initialTransactionId) next.transaction_id = initialTransactionId;
    return next;
  }, [page, tenantId, typeFilter, statusFilter, invoiceId, initialTransactionId]);

  const list = useSuperAdminList<TransactionRow>("transactions", params, canView);
  const [detailTarget, setDetailTarget] = useState<TransactionRow | null>(null);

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
          <p className={cn("mt-0.5 text-xs", SA_MUTED)}>{transactionDateTime(row.created_at)}</p>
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
      render: (row) => (
        <PlatformInvoiceLink invoiceId={row.platform_invoice_id} tenantId={row.tenant_id} />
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

      {initialTransactionId ? (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[var(--sa-border)] bg-[var(--sa-panel-raised)] px-4 py-3 text-sm">
          <span>Đang lọc giao dịch <span className="font-mono">#{initialTransactionId}</span></span>
          <Link href={billingListHref("transactions", { tenant_id: tenantId, platform_invoice_id: invoiceId, reconciliation_id: initialReconciliationId })} className={cn("inline-flex min-h-10 items-center gap-1 text-[var(--sa-accent)] hover:underline", SA_FOCUS)}>
            <X className="h-4 w-4" aria-hidden="true" /> Bỏ lọc giao dịch
          </Link>
        </div>
      ) : null}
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

      <div id="billing-reconciliation" className="scroll-mt-24">
        <BillingOperationsSection
          canManage={access.can(PERMISSIONS.financeManage)}
          tenantId={tenantId}
          invoiceId={invoiceId}
          reconciliationId={initialReconciliationId}
          clearReconciliationHref={billingListHref("transactions", { tenant_id: tenantId, platform_invoice_id: invoiceId, transaction_id: initialTransactionId }, "#billing-reconciliation")}
          onProcessed={() => void list.refetch()}
        />
      </div>

      {detailTarget ? (
        <TransactionDetailDialog
          key={`detail-${detailTarget.id}`}
          transaction={detailTarget}
          onClose={() => setDetailTarget(null)}
        />
      ) : null}
    </div>
  );
}

export function TransactionsFallback() {
  return (
    <div className="space-y-4">
      <PageHeader eyebrow="Gói cước & thanh toán" title="Giao dịch SaaS" />
      <LoadingBlock label="Đang tải bộ lọc…" />
    </div>
  );
}
