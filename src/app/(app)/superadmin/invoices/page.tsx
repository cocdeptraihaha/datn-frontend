"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Download,
  FileText,
  Loader2,
  Plus,
  QrCode,
  RefreshCw,
  Store,
  X,
} from "lucide-react";
import api from "@/lib/api";
import { unwrapData } from "@/lib/apiEnvelope";
import { toast } from "sonner";
import {
  describeMutationError,
  firstFieldError,
  getApiFieldErrors,
  getApiStatus,
  isApiUnavailable,
  useSuperAdminList,
} from "@/lib/superadmin/api";
import { PERMISSIONS, superadminEndpoint } from "@/lib/superadmin/contract";
import { newIdempotencyKey } from "@/lib/superadmin/idempotency";
import { useSuperAdminAccess } from "@/components/superadmin/SuperAdminAccess";
import {
  AccessDeniedBlock,
  ApiUnavailableBlock,
  ConfirmDialog,
  EmptyBlock,
  ErrorBlock,
  FieldError,
  LoadingBlock,
  Modal,
  Notice,
  PageHeader,
  Panel,
  ResourceTable,
  SA_BTN,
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

const PAGE_SIZE = 15;
const POSTGRES_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

const STATUS_OPTIONS = [
  { value: "", label: "Tất cả trạng thái" },
  { value: "paid", label: "Đã thanh toán" },
  { value: "pending", label: "Chờ thanh toán" },
  { value: "failed", label: "Thất bại" },
] as const;

type InvoiceRow = {
  id: number;
  invoice_number: string;
  amount: string;
  refunded_amount?: string | number | null;
  discount_amount?: string | number | null;
  status: string;
  environment?: string | null;
  is_sandbox?: boolean | null;
  billing_start: string | null;
  billing_end: string | null;
  paid_at: string | null;
  created_at: string | null;
  tenant: { id: string; name: string } | null;
  plan: { id: number; name: string } | null;
};

type ReconcilePayload = {
  invoice?: { invoice_number?: string | null; status?: string | null; amount?: string; refunded_amount?: string };
  totals?: { payments?: string; refunds?: string; net?: string };
  status?: string | null;
  transactions?: Array<{
    id: number;
    type?: string | null;
    status?: string | null;
    amount?: string;
    gateway?: string | null;
    environment?: string | null;
    external_id?: string | null;
    created_at?: string | null;
  }>;
  reconciliation_cases?: Array<{
    id?: number | string;
    issue?: string | null;
    status?: string | null;
    provider?: string | null;
    expected_amount?: string | number | null;
    received_amount?: string | number | null;
    created_at?: string | null;
    resolved_at?: string | null;
  }>;
};

type PaymentInstructionPayload = {
  environment?: string | null;
  amount?: string | null;
  currency?: string | null;
  reference?: string | null;
  expires_at?: string | null;
  qr_url?: string | null;
  transfer_content?: string | null;
  note?: string | null;
  bank?: {
    bank_bin?: string | null;
    bank_name?: string | null;
    account_number?: string | null;
    account_holder?: string | null;
  } | null;
};

const amountFormatter = new Intl.NumberFormat("vi-VN", {
  style: "currency",
  currency: "VND",
  maximumFractionDigits: 0,
});

const dateTimeFormatter = new Intl.DateTimeFormat("vi-VN", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "Asia/Ho_Chi_Minh",
});

function formatDateOnly(value?: string | null): string {
  if (!value) return "—";
  const match = POSTGRES_DATE_PATTERN.exec(value.trim());
  if (!match) return value;
  const [, year, month, day] = match;
  return `${day}/${month}/${year}`;
}

function formatDateTime(value?: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : dateTimeFormatter.format(date);
}

function formatBillingPeriod(start?: string | null, end?: string | null): string {
  if (!start && !end) return "—";
  if (start && end) return `${formatDateOnly(start)} – ${formatDateOnly(end)}`;
  if (start) return `Từ ${formatDateOnly(start)}`;
  return `Đến ${formatDateOnly(end)}`;
}

function formatAmount(value?: string | number | null): string {
  if (value === null || value === undefined || value === "") return "—";
  const amount = Number(value);
  return Number.isFinite(amount) ? amountFormatter.format(amount) : "—";
}

function InvoicesByTenant() {
  const searchParams = useSearchParams();
  const tenantId = searchParams.get("tenant_id")?.trim() || null;
  return <InvoicesContent key={tenantId ?? ""} tenantId={tenantId} />;
}

function InvoicesContent({ tenantId }: { tenantId: string | null }) {
  const access = useSuperAdminAccess();
  const canView = access.can(PERMISSIONS.invoicesView);
  const canManage = access.can(PERMISSIONS.financeManage);

  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [pdfBusyId, setPdfBusyId] = useState<number | null>(null);

  const list = useSuperAdminList<InvoiceRow>(
    "invoices",
    { page, per_page: PAGE_SIZE, ...(status ? { status } : {}), ...(tenantId ? { tenant_id: tenantId } : {}) },
    canView,
  );
  const rows = list.rows;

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

  const [refundTarget, setRefundTarget] = useState<InvoiceRow | null>(null);
  const [refundAmount, setRefundAmount] = useState("");
  const [refundReason, setRefundReason] = useState("");
  const [refundKey, setRefundKey] = useState("");
  const [refundError, setRefundError] = useState<string | null>(null);
  const [refundFieldErrors, setRefundFieldErrors] = useState<{ amount?: string; reason?: string }>({});
  const [refundBusy, setRefundBusy] = useState(false);

  const [payTarget, setPayTarget] = useState<InvoiceRow | null>(null);
  const [payKey, setPayKey] = useState("");
  const [payBusy, setPayBusy] = useState(false);
  const [payError, setPayError] = useState<string | null>(null);

  const [reconcileTarget, setReconcileTarget] = useState<InvoiceRow | null>(null);
  const reconcileQuery = useQuery({
    queryKey: ["superadmin", "invoices", "reconcile", String(reconcileTarget?.id ?? "")],
    queryFn: async () =>
      unwrapData<ReconcilePayload | null>(
        (await api.get(`${superadminEndpoint("invoices", reconcileTarget?.id ?? "")}/reconcile`)).data,
      ) ?? null,
    enabled: Boolean(reconcileTarget),
  });

  const [instructionTarget, setInstructionTarget] = useState<InvoiceRow | null>(null);
  const instructionQuery = useQuery({
    queryKey: ["superadmin", "invoices", "payment-instructions", String(instructionTarget?.id ?? "")],
    queryFn: async () =>
      unwrapData<PaymentInstructionPayload | null>(
        (
          await api.get(
            `${superadminEndpoint("invoices", instructionTarget?.id ?? "")}/payment-instructions`,
          )
        ).data,
      ) ?? null,
    enabled: Boolean(instructionTarget),
    retry: false,
  });
  const instructionError = (
    instructionQuery.error as {
      response?: { status?: number; data?: { code?: string; message?: string } };
    } | null
  )?.response;

  const [createOpen, setCreateOpen] = useState(false);
  const [createTenantId, setCreateTenantId] = useState(tenantId ?? "");
  const [createPlanId, setCreatePlanId] = useState("");
  const [createAmount, setCreateAmount] = useState("");
  const [createCoupon, setCreateCoupon] = useState("");
  const [createStart, setCreateStart] = useState("");
  const [createEnd, setCreateEnd] = useState("");
  const [createNotes, setCreateNotes] = useState("");
  const [createErrors, setCreateErrors] = useState<{
    tenant_id?: string;
    amount?: string;
    coupon_code?: string;
    billing_end?: string;
  }>({});
  const [createApiError, setCreateApiError] = useState<string | null>(null);
  const [createBusy, setCreateBusy] = useState(false);

  const tenantsOptions = useSuperAdminList<{ id: string; store_name?: string | null; data?: { store_name?: string | null } | null }>(
    "tenants",
    { per_page: 100 },
    canView && canManage && createOpen,
  );
  const plansOptions = useSuperAdminList<{ id: number; name: string; price?: string | number }>(
    "plans",
    { extended: 1 },
    canView && canManage && createOpen,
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
            {row.tenant ? (
              <Link
                href={`/superadmin/transactions?tenant_id=${encodeURIComponent(row.tenant.id)}`}
                className={cn("block min-h-8 items-center text-xs font-medium text-[var(--sa-accent)] hover:underline", SA_FOCUS)}
              >
                Giao dịch
              </Link>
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
            Đối soát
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
              onClick={() => {
                setPayError(null);
                setPayKey(newIdempotencyKey("pay"));
                setPayTarget(row);
              }}
              className={cn(SA_BTN_SECONDARY, "min-h-9 px-2.5 text-xs", SA_FOCUS)}
            >
              Thanh toán sandbox
            </button>
          ) : null}
          {canManage && row.status === "paid" && Number(row.amount || 0) > Number(row.refunded_amount || 0) ? (
            <button
              type="button"
              onClick={() => {
                const remaining = Math.max(0, Number(row.amount || 0) - Number(row.refunded_amount || 0));
                setRefundTarget(row);
                setRefundAmount(String(remaining));
                setRefundReason("");
                setRefundKey(newIdempotencyKey("refund"));
                setRefundError(null);
                setRefundFieldErrors({});
              }}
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
      <section className="space-y-4">
        <PageHeader eyebrow="Gói cước & thanh toán" title="Hóa đơn nền tảng" />
        <AccessDeniedBlock message="Bạn không có quyền xem hóa đơn nền tảng (billing.view)." />
      </section>
    );
  }

  const submitRefund = async () => {
    if (!refundTarget || refundBusy) return;
    const amount = Number(refundAmount);
    const maxRefund = Math.max(0, Number(refundTarget.amount || 0) - Number(refundTarget.refunded_amount || 0));
    const errors: { amount?: string; reason?: string } = {};
    if (!refundAmount.trim() || !Number.isFinite(amount) || amount <= 0) {
      errors.amount = "Số tiền hoàn phải lớn hơn 0.";
    } else if (amount > maxRefund) {
      errors.amount = `Không vượt quá ${maxRefund.toLocaleString("vi-VN")} đ còn lại.`;
    }
    if (!refundReason.trim()) errors.reason = "Vui lòng nhập lý do hoàn phí.";
    setRefundFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;
    setRefundBusy(true);
    setRefundError(null);
    try {
      await api.post(`${superadminEndpoint("invoices", refundTarget.id)}/refund`, {
        amount,
        reason: refundReason.trim(),
        idempotency_key: refundKey || undefined,
      });
      toast.success("Đã ghi nhận hoàn phí (sandbox).");
      setRefundTarget(null);
      void list.refetch();
    } catch (error: unknown) {
      const fieldErrors = getApiFieldErrors(error);
      setRefundFieldErrors({
        amount: firstFieldError(fieldErrors, "amount") || firstFieldError(fieldErrors, "invoice"),
        reason: firstFieldError(fieldErrors, "reason"),
      });
      const message = describeMutationError(error, "Hoàn phí thất bại.");
      setRefundError(message);
      toast.error(message);
    } finally {
      setRefundBusy(false);
    }
  };

  const confirmPay = async () => {
    if (!payTarget || payBusy) return;
    setPayBusy(true);
    setPayError(null);
    try {
      await api.post(`${superadminEndpoint("invoices", payTarget.id)}/pay`, {
        idempotency_key: payKey || undefined,
      });
      toast.success("Đã ghi nhận thanh toán sandbox.");
      setPayTarget(null);
      void list.refetch();
    } catch (error: unknown) {
      const message = describeMutationError(error, "Thanh toán sandbox thất bại.");
      setPayError(message);
      toast.error(message);
    } finally {
      setPayBusy(false);
    }
  };

  const openCreate = () => {
    setCreateTenantId(tenantId ?? "");
    setCreatePlanId("");
    setCreateAmount("");
    setCreateCoupon("");
    setCreateStart("");
    setCreateEnd("");
    setCreateNotes("");
    setCreateErrors({});
    setCreateApiError(null);
    setCreateOpen(true);
  };

  const submitCreate = async () => {
    if (createBusy) return;
    const errors: typeof createErrors = {};
    if (!createTenantId) errors.tenant_id = "Vui lòng chọn cửa hàng.";
    if (createAmount.trim() && (!Number.isFinite(Number(createAmount)) || Number(createAmount) < 0)) {
      errors.amount = "Số tiền phải là số không âm.";
    }
    if (createStart && createEnd && createEnd < createStart) {
      errors.billing_end = "Ngày kết thúc phải sau hoặc bằng ngày bắt đầu.";
    }
    setCreateErrors(errors);
    if (Object.keys(errors).length > 0) return;
    setCreateBusy(true);
    setCreateApiError(null);
    try {
      await api.post(superadminEndpoint("invoices"), {
        tenant_id: createTenantId,
        plan_id: createPlanId ? Number(createPlanId) : undefined,
        amount: createAmount.trim() ? Number(createAmount) : undefined,
        coupon_code: createCoupon.trim() || undefined,
        billing_start: createStart || undefined,
        billing_end: createEnd || undefined,
        notes: createNotes.trim() || undefined,
      });
      toast.success("Đã tạo hóa đơn chờ thanh toán (sandbox).");
      setCreateOpen(false);
      void list.refetch();
    } catch (error: unknown) {
      const fieldErrors = getApiFieldErrors(error);
      setCreateErrors({
        tenant_id: firstFieldError(fieldErrors, "tenant_id"),
        amount: firstFieldError(fieldErrors, "amount"),
        coupon_code: firstFieldError(fieldErrors, "coupon_code"),
        billing_end: firstFieldError(fieldErrors, "billing_end"),
      });
      const message = describeMutationError(error, "Tạo hóa đơn thất bại.");
      setCreateApiError(message);
      toast.error(message);
    } finally {
      setCreateBusy(false);
    }
  };

  return (
    <section className="space-y-4 sm:space-y-6" aria-labelledby="platform-invoices-heading">
      <PageHeader
        eyebrow="Gói cước & thanh toán"
        title="Hóa đơn nền tảng"
        description="Hóa đơn, thanh toán sandbox, hoàn phí và đối soát từng hóa đơn. Mọi giao dịch đều mang nhãn mô phỏng (sandbox); không gọi cổng thanh toán thật."
        actions={
          <>
            {canManage ? (
              <button type="button" onClick={openCreate} className={cn(SA_BTN, SA_FOCUS)}>
                <Plus className="h-4 w-4" aria-hidden="true" /> Tạo hóa đơn
              </button>
            ) : null}
            <button type="button" onClick={() => void list.refetch()} disabled={list.isFetching} className={cn(SA_BTN_SECONDARY, SA_FOCUS)}>
              <RefreshCw className={cn("h-4 w-4", list.isFetching && "motion-safe:animate-spin")} aria-hidden="true" /> Làm mới
            </button>
          </>
        }
      />

      {tenantId ? (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-[var(--sa-border)] bg-[var(--sa-panel-raised)] px-4 py-3 text-sm">
          <Store className="h-4 w-4 shrink-0 text-[var(--sa-muted)]" aria-hidden="true" />
          <span>
            Đang lọc theo cửa hàng: <span className="break-all font-mono font-medium">{tenantId}</span>
          </span>
          <Link href="/superadmin/invoices" className={cn("inline-flex min-h-10 items-center gap-1 rounded-lg font-medium text-[var(--sa-accent)] hover:underline", SA_FOCUS)}>
            <X className="h-4 w-4" aria-hidden="true" /> Bỏ lọc cửa hàng
          </Link>
        </div>
      ) : null}

      <Panel title="Bộ lọc hóa đơn">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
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
        emptyMessage={tenantId ? `Không có hóa đơn nào cho cửa hàng ${tenantId}.` : "Chưa có hóa đơn nào."}
        minWidth={1120}
      />

      <p className={cn("text-xs", SA_MUTED)}>
        Bản ghi thanh toán mô phỏng cũng có thể mang trạng thái “Đã thanh toán”. Hoàn phí không vượt số tiền thực đã trả; sự kiện lặp không ghi nhận tiền hai lần.
      </p>

      {refundTarget ? (
        <Modal
          title={`Hoàn phí hóa đơn ${refundTarget.invoice_number || `#${refundTarget.id}`}`}
          description={`Cửa hàng: ${refundTarget.tenant?.name || "Chưa gắn cửa hàng"} · Đã trả: ${formatAmount(refundTarget.amount)}${refundTarget.refunded_amount ? ` · Đã hoàn: ${formatAmount(refundTarget.refunded_amount)}` : ""}`}
          onClose={() => setRefundTarget(null)}
        >
          <div className="space-y-4">
            <div>
              <label htmlFor="refund-amount" className={SA_LABEL}>Số tiền hoàn (VNĐ) *</label>
              <input
                id="refund-amount"
                type="number"
                min="1"
                value={refundAmount}
                onChange={(event) => {
                  setRefundAmount(event.target.value);
                  setRefundFieldErrors((prev) => ({ ...prev, amount: undefined }));
                }}
                aria-invalid={refundFieldErrors.amount ? true : undefined}
                className={cn(SA_INPUT, "mt-1.5", SA_FOCUS)}
              />
              <FieldError id="refund-amount-error" message={refundFieldErrors.amount} />
            </div>
            <div>
              <label htmlFor="refund-reason" className={SA_LABEL}>Lý do hoàn phí *</label>
              <textarea
                id="refund-reason"
                value={refundReason}
                onChange={(event) => {
                  setRefundReason(event.target.value);
                  setRefundFieldErrors((prev) => ({ ...prev, reason: undefined }));
                }}
                rows={3}
                aria-invalid={refundFieldErrors.reason ? true : undefined}
                className={cn(SA_INPUT, "mt-1.5 h-auto py-2", SA_FOCUS)}
              />
              <FieldError id="refund-reason-error" message={refundFieldErrors.reason} />
            </div>
            {refundError ? <Notice tone="danger" role="alert">{refundError}</Notice> : null}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setRefundTarget(null)} className={cn(SA_BTN_SECONDARY, SA_FOCUS)}>
                Hủy
              </button>
              <button type="button" onClick={() => void submitRefund()} disabled={refundBusy} className={cn(SA_BTN, SA_FOCUS)}>
                {refundBusy ? <Loader2 className="h-4 w-4 motion-safe:animate-spin" aria-hidden="true" /> : null}
                {refundBusy ? "Đang hoàn phí…" : "Xác nhận hoàn phí"}
              </button>
            </div>
          </div>
        </Modal>
      ) : null}

      {payTarget ? (
        <ConfirmDialog
          title="Thanh toán hóa đơn (sandbox)"
          description={`Hóa đơn ${payTarget.invoice_number || `#${payTarget.id}`} · ${formatAmount(payTarget.amount)}`}
          confirmLabel="Thanh toán sandbox"
          busy={payBusy}
          error={payError}
          onCancel={() => setPayTarget(null)}
          onConfirm={() => void confirmPay()}
        >
          <p className={cn("text-sm", SA_MUTED)}>
            Ghi nhận giao dịch mô phỏng (gateway sepay_sandbox), không phải tiền thật. Gửi lặp cùng idempotency key không tạo giao dịch/gia hạn hai lần; hóa đơn đã thanh toán không bị trừ lần nữa.
          </p>
        </ConfirmDialog>
      ) : null}

      {reconcileTarget ? (
        <Modal
          title={`Đối soát hóa đơn ${reconcileTarget.invoice_number || `#${reconcileTarget.id}`}`}
          description="Đối chiếu tổng thanh toán/hoàn phí với số tiền hóa đơn."
          onClose={() => setReconcileTarget(null)}
          wide
        >
          {reconcileQuery.isLoading ? (
            <LoadingBlock label="Đang đối soát…" />
          ) : reconcileQuery.isError ? (
            isApiUnavailable(reconcileQuery.error) ? (
              <ApiUnavailableBlock
                endpoint={`GET /superadmin/invoices/${reconcileTarget.id}/reconcile`}
                onRetry={() => void reconcileQuery.refetch()}
                retrying={reconcileQuery.isFetching}
              />
            ) : (
              <ErrorBlock error={reconcileQuery.error} onRetry={() => void reconcileQuery.refetch()} retrying={reconcileQuery.isFetching} />
            )
          ) : !reconcileQuery.data ? (
            <EmptyBlock>Không có dữ liệu đối soát.</EmptyBlock>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status={reconcileQuery.data.status || "pending"} />
                <span className={cn("text-xs", SA_MUTED)}>
                  Đã trả: {formatAmount(reconcileQuery.data.invoice?.amount)} · Đã hoàn:{" "}
                  {formatAmount(reconcileQuery.data.invoice?.refunded_amount)}
                </span>
              </div>
              <dl className="grid gap-2 sm:grid-cols-3">
                <div className="rounded-lg bg-[var(--sa-panel-raised)] px-3 py-2">
                  <dt className={cn("text-xs", SA_MUTED)}>Tổng thanh toán</dt>
                  <dd className="mt-0.5 font-semibold tabular-nums">{formatAmount(reconcileQuery.data.totals?.payments)}</dd>
                </div>
                <div className="rounded-lg bg-[var(--sa-panel-raised)] px-3 py-2">
                  <dt className={cn("text-xs", SA_MUTED)}>Tổng hoàn</dt>
                  <dd className="mt-0.5 font-semibold tabular-nums">{formatAmount(reconcileQuery.data.totals?.refunds)}</dd>
                </div>
                <div className="rounded-lg bg-[var(--sa-panel-raised)] px-3 py-2">
                  <dt className={cn("text-xs", SA_MUTED)}>Thực thu ròng</dt>
                  <dd className="mt-0.5 font-semibold tabular-nums">{formatAmount(reconcileQuery.data.totals?.net)}</dd>
                </div>
              </dl>
              {(reconcileQuery.data.transactions ?? []).length === 0 ? (
                <EmptyBlock>Chưa có giao dịch nào cho hóa đơn này.</EmptyBlock>
              ) : (
                <ul className="space-y-2">
                  {(reconcileQuery.data.transactions ?? []).map((transaction) => (
                    <li key={transaction.id} className="rounded-lg border border-[var(--sa-border)] bg-[var(--sa-panel-raised)] px-3 py-2 text-sm">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs">{transaction.type || "payment"}</span>
                        <StatusBadge status={transaction.status || "pending"} />
                        <span className="tabular-nums font-semibold">{formatAmount(transaction.amount)}</span>
                        <span className={cn("text-xs", SA_MUTED)}>{transaction.gateway || "—"} · {transaction.environment || "—"}</span>
                      </div>
                      <p className={cn("mt-1 text-xs", SA_MUTED)}>
                        {transaction.external_id || `#${transaction.id}`} · {formatDateTime(transaction.created_at)}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
              {(reconcileQuery.data.reconciliation_cases ?? []).length > 0 ? (
                <div>
                  <h3 className={cn("mb-2 text-xs font-semibold uppercase tracking-wide", SA_MUTED)}>
                    Vụ đối soát
                  </h3>
                  <ul className="space-y-2">
                    {(reconcileQuery.data.reconciliation_cases ?? []).map((item) => (
                      <li
                        key={String(item.id ?? item.issue ?? "")}
                        className="rounded-lg border border-[color:var(--sa-warning)] bg-[var(--sa-panel-raised)] px-3 py-2 text-xs"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <StatusBadge status={item.status || "open"} />
                          <span className="font-semibold">{item.issue || "Vấn đề"}</span>
                          <span className={SA_MUTED}>{item.provider || "sepay_sandbox"}</span>
                        </div>
                        <p className={cn("mt-1", SA_MUTED)}>
                          Mong đợi: {formatAmount(item.expected_amount)} · Nhận:{" "}
                          {formatAmount(item.received_amount)} · Tạo: {formatDateTime(item.created_at)}
                        </p>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </div>
          )}
        </Modal>
      ) : null}

      {instructionTarget ? (
        <Modal
          title={`Hướng dẫn thanh toán ${instructionTarget.invoice_number || `#${instructionTarget.id}`}`}
          description="Hướng dẫn chuyển khoản VietQR sandbox do backend cung cấp; không gọi cổng thanh toán thật."
          onClose={() => setInstructionTarget(null)}
          wide
        >
          {instructionQuery.isLoading ? (
            <LoadingBlock label="Đang tải hướng dẫn thanh toán…" />
          ) : instructionQuery.isError ? (
            instructionError?.status === 503 ||
            instructionError?.data?.code === "payment_instructions_unconfigured" ||
            instructionError?.status === 422 ? (
              <Notice tone="warning" title="Chưa có hướng dẫn thanh toán">
                {instructionError?.data?.message ||
                  "Backend chưa cấu hình tài khoản ngân hàng sandbox hoặc hóa đơn không còn chờ thanh toán."}
              </Notice>
            ) : isApiUnavailable(instructionQuery.error) ? (
              <ApiUnavailableBlock
                endpoint={`GET /superadmin/invoices/${instructionTarget.id}/payment-instructions`}
                onRetry={() => void instructionQuery.refetch()}
                retrying={instructionQuery.isFetching}
              />
            ) : (
              <ErrorBlock
                error={instructionQuery.error}
                onRetry={() => void instructionQuery.refetch()}
                retrying={instructionQuery.isFetching}
              />
            )
          ) : !instructionQuery.data ? (
            <EmptyBlock>Không có dữ liệu hướng dẫn thanh toán.</EmptyBlock>
          ) : (
            <div className="space-y-4">
              <Notice tone="warning" title="Môi trường sandbox">
                Chỉ mô phỏng thanh toán; không chuyển tiền thật. Hóa đơn chỉ được ghi nhận khi backend xác thực đúng số tiền và nội dung qua webhook sandbox.
              </Notice>
              <div className="grid gap-4 md:grid-cols-[180px_1fr]">
                {instructionQuery.data.qr_url ? (
                  <div className="flex flex-col items-center gap-2 rounded-lg border border-[var(--sa-border)] bg-[var(--sa-panel-raised)] p-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={instructionQuery.data.qr_url}
                      alt="Mã VietQR sandbox cho hóa đơn"
                      width={160}
                      height={160}
                      loading="lazy"
                      className="h-40 w-40 object-contain"
                    />
                    <p className={cn("text-center text-[11px]", SA_MUTED)}>VietQR sandbox</p>
                  </div>
                ) : null}
                <dl className="grid gap-2 text-sm sm:grid-cols-2">
                  <div>
                    <dt className={cn("text-xs", SA_MUTED)}>Số tiền</dt>
                    <dd className="mt-0.5 font-semibold tabular-nums">{formatAmount(instructionQuery.data.amount)}</dd>
                  </div>
                  <div>
                    <dt className={cn("text-xs", SA_MUTED)}>Mã tham chiếu</dt>
                    <dd className="mt-0.5 break-all font-mono text-xs font-semibold">{instructionQuery.data.reference || "—"}</dd>
                  </div>
                  <div>
                    <dt className={cn("text-xs", SA_MUTED)}>Nội dung chuyển khoản</dt>
                    <dd className="mt-0.5 break-all font-mono text-xs font-semibold">{instructionQuery.data.transfer_content || instructionQuery.data.reference || "—"}</dd>
                  </div>
                  <div>
                    <dt className={cn("text-xs", SA_MUTED)}>Hạn thanh toán</dt>
                    <dd className="mt-0.5">{formatDateTime(instructionQuery.data.expires_at)}</dd>
                  </div>
                  <div>
                    <dt className={cn("text-xs", SA_MUTED)}>Ngân hàng</dt>
                    <dd className="mt-0.5">
                      {instructionQuery.data.bank?.bank_name || instructionQuery.data.bank?.bank_bin || "—"}
                      {instructionQuery.data.bank?.bank_name && instructionQuery.data.bank?.bank_bin
                        ? ` (${instructionQuery.data.bank.bank_bin})`
                        : ""}
                    </dd>
                  </div>
                  <div>
                    <dt className={cn("text-xs", SA_MUTED)}>Số tài khoản</dt>
                    <dd className="mt-0.5 break-all font-mono text-xs font-semibold">{instructionQuery.data.bank?.account_number || "—"}</dd>
                  </div>
                  <div className="sm:col-span-2">
                    <dt className={cn("text-xs", SA_MUTED)}>Chủ tài khoản</dt>
                    <dd className="mt-0.5">{instructionQuery.data.bank?.account_holder || "—"}</dd>
                  </div>
                </dl>
              </div>
              {instructionQuery.data.note ? (
                <p className={cn("flex items-start gap-2 rounded-lg border border-[var(--sa-border)] bg-[var(--sa-panel-raised)] px-3 py-2 text-xs", SA_MUTED)}>
                  <QrCode className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  {instructionQuery.data.note}
                </p>
              ) : null}
            </div>
          )}
        </Modal>
      ) : null}

      {createOpen ? (
        <Modal
          title="Tạo hóa đơn nền tảng"
          description="Hóa đơn được tạo ở trạng thái chờ thanh toán (sandbox). Có thể áp mã giảm giá hợp lệ."
          onClose={() => setCreateOpen(false)}
          wide
        >
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="invoice-tenant" className={SA_LABEL}>Cửa hàng *</label>
                <select
                  id="invoice-tenant"
                  value={createTenantId}
                  onChange={(event) => {
                    setCreateTenantId(event.target.value);
                    setCreateErrors((prev) => ({ ...prev, tenant_id: undefined }));
                  }}
                  className={cn(SA_SELECT, "mt-1.5", SA_FOCUS)}
                >
                  <option value="">-- Chọn cửa hàng --</option>
                  {tenantsOptions.rows.map((tenant) => (
                    <option key={tenant.id} value={tenant.id}>
                      {tenant.store_name?.trim() || tenant.data?.store_name?.trim() || tenant.id}
                    </option>
                  ))}
                </select>
                <FieldError id="invoice-tenant-error" message={createErrors.tenant_id} />
              </div>
              <div>
                <label htmlFor="invoice-plan" className={SA_LABEL}>Gói dịch vụ (tùy chọn)</label>
                <select
                  id="invoice-plan"
                  value={createPlanId}
                  onChange={(event) => setCreatePlanId(event.target.value)}
                  className={cn(SA_SELECT, "mt-1.5", SA_FOCUS)}
                >
                  <option value="">Theo số tiền nhập tay</option>
                  {plansOptions.rows.map((plan) => (
                    <option key={plan.id} value={String(plan.id)}>
                      {plan.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="invoice-amount" className={SA_LABEL}>Số tiền (VNĐ, tùy chọn)</label>
                <input
                  id="invoice-amount"
                  type="number"
                  min="0"
                  value={createAmount}
                  onChange={(event) => setCreateAmount(event.target.value)}
                  className={cn(SA_INPUT, "mt-1.5", SA_FOCUS)}
                  placeholder="Để trống = theo giá gói"
                />
                <FieldError id="invoice-amount-error" message={createErrors.amount} />
              </div>
              <div>
                <label htmlFor="invoice-coupon" className={SA_LABEL}>Mã giảm giá</label>
                <input
                  id="invoice-coupon"
                  value={createCoupon}
                  onChange={(event) => setCreateCoupon(event.target.value.toUpperCase())}
                  className={cn(SA_INPUT, "mt-1.5 font-mono", SA_FOCUS)}
                />
                <FieldError id="invoice-coupon-error" message={createErrors.coupon_code} />
              </div>
              <div>
                <label htmlFor="invoice-start" className={SA_LABEL}>Kỳ bắt đầu</label>
                <input
                  id="invoice-start"
                  type="date"
                  value={createStart}
                  onChange={(event) => setCreateStart(event.target.value)}
                  className={cn(SA_INPUT, "mt-1.5", SA_FOCUS)}
                />
              </div>
              <div>
                <label htmlFor="invoice-end" className={SA_LABEL}>Kỳ kết thúc</label>
                <input
                  id="invoice-end"
                  type="date"
                  value={createEnd}
                  onChange={(event) => setCreateEnd(event.target.value)}
                  className={cn(SA_INPUT, "mt-1.5", SA_FOCUS)}
                />
                <FieldError id="invoice-end-error" message={createErrors.billing_end} />
              </div>
            </div>
            <div>
              <label htmlFor="invoice-notes" className={SA_LABEL}>Ghi chú</label>
              <textarea
                id="invoice-notes"
                value={createNotes}
                onChange={(event) => setCreateNotes(event.target.value)}
                rows={2}
                className={cn(SA_INPUT, "mt-1.5 h-auto py-2", SA_FOCUS)}
              />
            </div>
            {createApiError ? (
              <Notice tone="danger" role="alert">
                {createApiError}
              </Notice>
            ) : null}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setCreateOpen(false)} className={cn(SA_BTN_SECONDARY, SA_FOCUS)}>
                Hủy
              </button>
              <button type="button" onClick={() => void submitCreate()} disabled={createBusy} className={cn(SA_BTN, SA_FOCUS)}>
                <FileText className="h-4 w-4" aria-hidden="true" />
                {createBusy ? "Đang tạo…" : "Tạo hóa đơn"}
              </button>
            </div>
          </div>
        </Modal>
      ) : null}
    </section>
  );
}

function InvoicesFallback() {
  return (
    <section className="space-y-4" aria-busy="true">
      <PageHeader eyebrow="Gói cước & thanh toán" title="Hóa đơn nền tảng" />
      <LoadingBlock label="Đang tải…" />
    </section>
  );
}

export default function PlatformInvoicesPage() {
  return (
    <Suspense fallback={<InvoicesFallback />}>
      <InvoicesByTenant />
    </Suspense>
  );
}
