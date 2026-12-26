"use client";

import Link from "next/link";
import { useCallback, useMemo, useState } from "react";
import { Download, Loader2, RefreshCw, Search, Store, X } from "lucide-react";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import api from "@/lib/api";
import { toast } from "sonner";
import {
  describeMutationError,
  getApiStatus,
  useSuperAdminList,
} from "@/lib/superadmin/api";
import { PERMISSIONS, superadminEndpoint } from "@/lib/superadmin/contract";
import { billingListHref } from "@/lib/superadmin/billingLinks";
import { useSuperAdminAccess } from "@/components/superadmin/SuperAdminAccess";
import BillingOperationsSection from "@/components/superadmin/BillingOperationsSection";
import {
  AccessDeniedBlock,
  LoadingBlock,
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
import { cn } from "@/lib/utils";
import { formatAmount, formatBillingPeriod, formatDateTime } from "./format";
import type { InvoiceRow } from "./types";
import RefundInvoiceDialog from "./RefundInvoiceDialog";
import PayInvoiceDialog from "./PayInvoiceDialog";
import ReconcileInvoiceDialog from "./ReconcileInvoiceDialog";
import PaymentInstructionDialog from "./PaymentInstructionDialog";
import CancelInvoiceDialog from "./CancelInvoiceDialog";

const PAGE_SIZE = 10;
const SEARCH_DEBOUNCE_MS = 300;

const STATUS_OPTIONS = [
  { value: "", label: "Tất cả trạng thái" },
  { value: "paid", label: "Đã thanh toán" },
  { value: "pending", label: "Chờ thanh toán" },
  { value: "failed", label: "Thất bại" },
  { value: "cancelled", label: "Đã hủy" },
] as const;

export default function InvoiceList({
  tenantId,
  invoiceId = null,
  initialTransactionId = null,
  initialReconciliationId = null,
}: {
  tenantId: string | null;
  invoiceId?: string | null;
  initialTransactionId?: string | null;
  initialReconciliationId?: string | null;
}) {
  const access = useSuperAdminAccess();
  const canView = access.can(PERMISSIONS.invoicesView);
  const canManage = access.can(PERMISSIONS.financeManage);

  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search.trim(), SEARCH_DEBOUNCE_MS);
  const [page, setPage] = useState(1);
  const [pdfBusyId, setPdfBusyId] = useState<number | null>(null);

  const [refundTarget, setRefundTarget] = useState<InvoiceRow | null>(null);
  const [payTarget, setPayTarget] = useState<InvoiceRow | null>(null);
  const [cancelTarget, setCancelTarget] = useState<InvoiceRow | null>(null);
  const [reconcileTarget, setReconcileTarget] = useState<InvoiceRow | null>(null);
  const [deepDismissed, setDeepDismissed] = useState(false);
  const [operationsOpen, setOperationsOpen] = useState(false);
  const [instructionTarget, setInstructionTarget] = useState<InvoiceRow | null>(null);

  const list = useSuperAdminList<InvoiceRow>(
    "invoices",
    { page, per_page: PAGE_SIZE, ...(debouncedSearch ? { search: debouncedSearch } : {}), ...(status ? { status } : {}), ...(tenantId ? { tenant_id: tenantId } : {}), ...(invoiceId ? { invoice_id: invoiceId } : {}) },
    canView,
  );
  const rows = list.rows;
  const isDeepLinkedTarget = (row: InvoiceRow) =>
    invoiceId === String(row.id) && (!tenantId || row.tenant?.id === tenantId);
  const deepLinkedTarget =
    !deepDismissed && invoiceId && (initialTransactionId || initialReconciliationId)
      ? rows.find(isDeepLinkedTarget) ?? null
      : null;
  const activeDetailTarget = reconcileTarget ?? deepLinkedTarget;

  const downloadInvoicePdf = useCallback(
    async (row: InvoiceRow) => {
      if (pdfBusyId !== null) return;
      setPdfBusyId(row.id);
      try {
        const response = await api.get(`${superadminEndpoint("invoices", row.id)}/pdf`, {
          responseType: "blob",
        });
        const data = response.data;
        const blob =
          data instanceof Blob
            ? data
            : new Blob([data as BlobPart], { type: "application/pdf" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `${row.invoice_number?.trim() || `invoice-${row.id}`}.pdf`;
        link.rel = "noopener";
        document.body.appendChild(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(url);
      } catch (error: unknown) {
        const message = describeMutationError(error, "Không tải được PDF hóa đơn.");
        toast.error(message);
        console.error("[superadmin/invoices] pdf download error", getApiStatus(error) ?? "unknown");
      } finally {
        setPdfBusyId(null);
      }
    },
    [pdfBusyId],
  );

  const columns = useMemo<ResourceColumn<InvoiceRow>[]>(() => {
    const base: ResourceColumn<InvoiceRow>[] = [
      {
        key: "number",
        header: "Số hóa đơn",
        render: (row) => (
          <div>
            <p className="break-all font-mono text-xs font-semibold">{row.invoice_number?.trim() || "—"}</p>
            <p className={cn("mt-0.5 text-xs", SA_MUTED)}>Tạo: {formatDateTime(row.created_at)}</p>
          </div>
        ),
      },
      {
        key: "tenant",
        header: "Cửa hàng",
        render: (row) =>
          row.tenant ? (
            <Link
              href={`/superadmin/tenants/${encodeURIComponent(row.tenant.id)}`}
              className={cn("inline-flex items-center gap-2 font-medium text-[var(--sa-accent)] hover:underline", SA_FOCUS)}
            >
              <Store className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="break-words">{row.tenant.name?.trim() || "Cửa hàng chưa đặt tên"}</span>
            </Link>
          ) : (
            <span className={cn("text-xs", SA_MUTED)}>Chưa gắn cửa hàng</span>
          ),
      },
      {
        key: "plan",
        header: "Gói",
        render: (row) => <span className="text-sm">{row.plan?.name?.trim() || "Chưa gán gói"}</span>,
      },
      {
        key: "amount",
        header: "Số tiền",
        headerClassName: "text-right",
        className: "text-right whitespace-nowrap",
        render: (row) => (
          <div>
            <p className="font-semibold tabular-nums">{formatAmount(row.amount)}</p>
            {row.discount_amount && Number(row.discount_amount) > 0 ? (
              <p className={cn("text-xs", SA_MUTED)}>Giảm: {formatAmount(row.discount_amount)}</p>
            ) : null}
            {row.refunded_amount && Number(row.refunded_amount) > 0 ? (
              <p className="text-xs text-[var(--sa-danger)]">Đã hoàn: {formatAmount(row.refunded_amount)}</p>
            ) : null}
          </div>
        ),
      },
      {
        key: "status",
        header: "Trạng thái",
        render: (row) => (
          <div className="flex flex-wrap items-center gap-1.5">
            <StatusBadge status={row.status} />
            {row.is_sandbox === true || (row.environment || "").toLowerCase().includes("sandbox") ? (
              <span className="inline-flex items-center rounded-full border border-[color:var(--sa-warning)] px-2 py-0.5 text-[11px] font-medium text-[var(--sa-warning)]">
                Mô phỏng
              </span>
            ) : row.environment ? (
              <span className="inline-flex items-center rounded-full border border-[color:var(--sa-accent)] px-2 py-0.5 text-[11px] font-medium text-[var(--sa-accent)]">
                Thật
              </span>
            ) : null}
          </div>
        ),
      },
      {
        key: "billing",
        header: "Kỳ thanh toán",
        className: "whitespace-nowrap",
        render: (row) => (
          <span className={cn("text-xs", SA_MUTED)}>{formatBillingPeriod(row.billing_start, row.billing_end)}</span>
        ),
      },
      {
        key: "paid",
        header: "Ngày thanh toán",
        className: "whitespace-nowrap",
        render: (row) => (
          <span className={cn("text-xs", SA_MUTED)}>{row.paid_at ? formatDateTime(row.paid_at) : "Chưa ghi nhận"}</span>
        ),
      },
    ];

    base.push({
      key: "actions",
      header: "Thao tác",
      headerClassName: "text-right",
      className: "text-right",
      render: (row) => (
        <div className="flex flex-wrap justify-end gap-1.5">
          <button
            type="button"
            onClick={() => void downloadInvoicePdf(row)}
            disabled={pdfBusyId === row.id}
            aria-label={`Tải PDF hóa đơn ${row.invoice_number || `#${row.id}`}`}
            className={cn(SA_BTN_SECONDARY, "min-h-9 px-2.5 text-xs", SA_FOCUS)}
          >
            {pdfBusyId === row.id ? (
              <Loader2 className="h-3.5 w-3.5 motion-safe:animate-spin" aria-hidden="true" />
            ) : (
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            PDF
          </button>
          <button
            type="button"
            onClick={() => setReconcileTarget(row)}
            className={cn(SA_BTN_SECONDARY, "min-h-9 px-2.5 text-xs", SA_FOCUS)}
          >
            Chi tiết
          </button>
          {row.status === "pending" ? (
            <button
              type="button"
              onClick={() => setInstructionTarget(row)}
              className={cn(SA_BTN_SECONDARY, "min-h-9 px-2.5 text-xs", SA_FOCUS)}
            >
              Hướng dẫn thanh toán
            </button>
          ) : null}
          {canManage && row.status === "pending" ? (
            <button
              type="button"
              onClick={() => setPayTarget(row)}
              className={cn(SA_BTN_SECONDARY, "min-h-9 px-2.5 text-xs", SA_FOCUS)}
            >
              Thanh toán sandbox
            </button>
          ) : null}
          {canManage && row.status === "pending" ? (
            <button
              type="button"
              onClick={() => setCancelTarget(row)}
              className={cn(SA_BTN_SECONDARY, "min-h-9 px-2.5 text-xs", SA_FOCUS)}
            >
              Hủy hóa đơn
            </button>
          ) : null}
          {canManage && row.status === "paid" && Number(row.amount || 0) > Number(row.refunded_amount || 0) ? (
            <button
              type="button"
              onClick={() => setRefundTarget(row)}
              className={cn(SA_BTN_SECONDARY, "min-h-9 px-2.5 text-xs", SA_FOCUS)}
            >
              Hoàn phí
            </button>
          ) : null}
        </div>
      ),
    });
    return base;
  }, [canManage, downloadInvoicePdf, pdfBusyId]);

  if (!canView) {
    return (
      <div className="space-y-4 sm:space-y-6">
        <PageHeader eyebrow="Gói cước & thanh toán" title="Hóa đơn nền tảng" />
        <AccessDeniedBlock message="Bạn không có quyền xem hóa đơn nền tảng (billing.view)." />
      </div>
    );
  }

  return (
    <div className="space-y-4 sm:space-y-6">
      <PageHeader
        eyebrow="Gói cước & thanh toán"
        title="Hóa đơn nền tảng"
        description="Hóa đơn, thanh toán sandbox, hoàn phí và đối soát từng hóa đơn. Mọi giao dịch đều mang nhãn mô phỏng (sandbox); không gọi cổng thanh toán thật."
        actions={
          <button type="button" onClick={() => void list.refetch()} disabled={list.isFetching} className={cn(SA_BTN_SECONDARY, SA_FOCUS)}>
            <RefreshCw className={cn("h-4 w-4", list.isFetching && "motion-safe:animate-spin")} aria-hidden="true" /> Làm mới
          </button>
        }
      />

      {tenantId ? (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-[var(--sa-border)] bg-[var(--sa-panel-raised)] px-4 py-3 text-sm">
          <Store className="h-4 w-4 shrink-0 text-[var(--sa-muted)]" aria-hidden="true" />
          <span>
            Đang lọc theo cửa hàng: <span className="break-all font-mono font-medium">{tenantId}</span>
          </span>
          <Link href={billingListHref("invoices", { invoice_id: invoiceId })} className={cn("inline-flex min-h-10 items-center gap-1 rounded-lg font-medium text-[var(--sa-accent)] hover:underline", SA_FOCUS)}>
            <X className="h-4 w-4" aria-hidden="true" /> Bỏ lọc cửa hàng
          </Link>
        </div>
      ) : null}

      {invoiceId ? (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-[var(--sa-border)] bg-[var(--sa-panel-raised)] px-4 py-3 text-sm">
          <span>Đang lọc theo hóa đơn: <span className="break-all font-mono font-medium">#{invoiceId}</span></span>
          <Link href={billingListHref("invoices", { tenant_id: tenantId })} className={cn("inline-flex min-h-10 items-center gap-1 rounded-lg font-medium text-[var(--sa-accent)] hover:underline", SA_FOCUS)}>
            <X className="h-4 w-4" aria-hidden="true" /> Bỏ lọc hóa đơn
          </Link>
        </div>
      ) : null}

      <Panel title="Bộ lọc hóa đơn">
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between">
          <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-end">
            <div className="min-w-0 sm:w-72">
              <label htmlFor="invoice-search" className={SA_LABEL}>
                Tìm kiếm
              </label>
              <div className="relative mt-1.5">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--sa-muted)]" aria-hidden="true" />
                <input
                  id="invoice-search"
                  type="search"
                  placeholder="Tìm theo tên hoặc mã cửa hàng, số hóa đơn…"
                  value={search}
                  onChange={(event) => {
                    setSearch(event.target.value);
                    setPage(1);
                  }}
                  className={cn(SA_INPUT, "h-11 pl-9", SA_FOCUS)}
                />
              </div>
            </div>
            <div className="sm:w-64">
              <label htmlFor="invoice-status" className={SA_LABEL}>Trạng thái</label>
              <select
                id="invoice-status"
                value={status}
                onChange={(event) => {
                  setStatus(event.target.value);
                  setPage(1);
                }}
                className={cn(SA_SELECT, "mt-1.5", SA_FOCUS)}
              >
                {STATUS_OPTIONS.map((option) => (
                  <option key={option.value || "all"} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
          {list.pageInfo ? (
            <p className={cn("text-sm", SA_MUTED)} aria-live="polite">
              {list.pageInfo.total.toLocaleString("vi-VN")} hóa đơn
            </p>
          ) : null}
        </div>
      </Panel>

      <ResourceTable
        label="Danh sách hóa đơn nền tảng"
        rows={rows}
        columns={columns}
        rowKey={(row) => row.id}
        loading={list.isLoading}
        error={list.isError ? list.error : null}
        isFetching={list.isFetching}
        onRetry={() => void list.refetch()}
        pageInfo={list.pageInfo}
        onPageChange={setPage}
        itemLabel="hóa đơn"
        emptyMessage={invoiceId ? `Không tìm thấy hóa đơn #${invoiceId} phù hợp bộ lọc.` : tenantId ? `Không có hóa đơn nào cho cửa hàng ${tenantId}.` : debouncedSearch ? `Không tìm thấy hóa đơn phù hợp với từ khóa “${debouncedSearch}”.` : "Chưa có hóa đơn nào."}
        minWidth={1120}
        mobileLayout={{
          summaryKeys: ["number", "tenant", "amount", "status"],
          wideKeys: ["number", "tenant"],
        }}
      />

      <div>
        <button
          type="button"
          onClick={() => setOperationsOpen((open) => !open)}
          aria-expanded={operationsOpen}
          aria-controls="invoice-billing-operations"
          className={cn(SA_BTN_SECONDARY, SA_FOCUS)}
        >
          Đối soát & sự kiện thanh toán sandbox
        </button>
      </div>

      {operationsOpen ? (
        <div id="invoice-billing-operations">
          <BillingOperationsSection
            canManage={canManage}
            tenantId={tenantId ?? ""}
            invoiceId={invoiceId ?? ""}
            onProcessed={() => void list.refetch()}
          />
        </div>
      ) : null}

      <p className={cn("text-xs", SA_MUTED)}>
        Bản ghi thanh toán mô phỏng cũng có thể mang trạng thái “Đã thanh toán”. Hoàn phí không vượt số tiền thực đã trả; sự kiện lặp không ghi nhận tiền hai lần.
      </p>

      {refundTarget ? (
        <RefundInvoiceDialog
          key={`refund-${refundTarget.id}`}
          invoice={refundTarget}
          onClose={() => setRefundTarget(null)}
          onDone={() => {
            setRefundTarget(null);
            void list.refetch();
          }}
        />
      ) : null}

      {payTarget ? (
        <PayInvoiceDialog
          key={`pay-${payTarget.id}`}
          invoice={payTarget}
          onClose={() => setPayTarget(null)}
          onDone={() => {
            setPayTarget(null);
            void list.refetch();
          }}
        />
      ) : null}

      {cancelTarget ? (
        <CancelInvoiceDialog
          key={`cancel-${cancelTarget.id}`}
          invoice={cancelTarget}
          onClose={() => setCancelTarget(null)}
          onDone={() => {
            setCancelTarget(null);
            void list.refetch();
          }}
        />
      ) : null}

      {activeDetailTarget ? (
        <ReconcileInvoiceDialog
          key={`reconcile-${activeDetailTarget.id}-${
            isDeepLinkedTarget(activeDetailTarget)
              ? `${initialTransactionId ?? ""}-${initialReconciliationId ?? ""}`
              : ""
          }`}
          invoice={activeDetailTarget}
          initialTransactionId={
            isDeepLinkedTarget(activeDetailTarget) ? initialTransactionId : null
          }
          initialReconciliationId={
            isDeepLinkedTarget(activeDetailTarget) ? initialReconciliationId : null
          }
          onClose={() => {
            setDeepDismissed(true);
            setReconcileTarget(null);
          }}
        />
      ) : null}

      {instructionTarget ? (
        <PaymentInstructionDialog
          key={`instruction-${instructionTarget.id}`}
          invoice={instructionTarget}
          onClose={() => setInstructionTarget(null)}
        />
      ) : null}

    </div>
  );
}

export function InvoicesFallback() {
  return (
    <div className="space-y-4 sm:space-y-6" aria-busy="true">
      <PageHeader eyebrow="Gói cước & thanh toán" title="Hóa đơn nền tảng" />
      <LoadingBlock label="Đang tải…" />
    </div>
  );
}
