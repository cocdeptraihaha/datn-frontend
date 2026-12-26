"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { RefreshCw, Send, X } from "lucide-react";
import PlatformInvoiceLink from "./PlatformInvoiceLink";
import { toast } from "sonner";
import api from "@/lib/api";
import { unwrapData, unwrapList } from "@/lib/apiEnvelope";
import {
  describeMutationError,
  firstFieldError,
  getApiFieldErrors,
} from "@/lib/superadmin/api";
import { newIdempotencyKey } from "@/lib/superadmin/idempotency";
import { superadminEndpoint } from "@/lib/superadmin/contract";
import {
  EmptyBlock,
  ErrorBlock,
  LoadingBlock,
  Modal,
  Notice,
  Panel,
  SA_BTN,
  SA_BTN_SECONDARY,
  SA_FOCUS,
  SA_INPUT,
  SA_LABEL,
  SA_MUTED,
  SA_SELECT,
  SaField,
  StatusBadge,
} from "@/components/superadmin/ui";
import { formatMoney } from "@/lib/format";
import { cn } from "@/lib/utils";

type ReconciliationCase = {
  id?: string | number;
  platform_invoice_id?: number | null;
  tenant_id?: string | null;
  provider?: string | null;
  event_id?: string | null;
  invoice_reference?: string | null;
  issue?: string | null;
  expected_amount?: string | number | null;
  received_amount?: string | number | null;
  status?: string | null;
  resolved_at?: string | null;
  created_at?: string | null;
};

type EventForm = {
  eventId: string;
  type: string;
  invoiceId: string;
  reference: string;
  amount: string;
  reason: string;
};

const EVENT_TYPES = [
  { value: "invoice.paid", label: "invoice.paid — thanh toán hóa đơn" },
  { value: "payment.succeeded", label: "payment.succeeded — thanh toán thành công" },
  { value: "invoice.payment_succeeded", label: "invoice.payment_succeeded" },
  { value: "invoice.refunded", label: "invoice.refunded — hoàn phí hóa đơn" },
  { value: "refund.succeeded", label: "refund.succeeded — hoàn phí thành công" },
] as const;

const OUTCOME_LABELS: Record<string, string> = {
  processed: "Đã xử lý thành công",
  duplicate: "Sự kiện trùng — bỏ qua, không ghi nhận lần hai",
  duplicate_payment: "Thanh toán lặp — không ghi tiền lần hai",
  out_of_order_ignored: "Sai thứ tự — bỏ qua",
  out_of_order_unpaid: "Hoàn phí trước khi thanh toán — bị từ chối",
  underpaid: "Thiếu tiền — chưa ghi nhận thanh toán",
  overpaid: "Thừa tiền — chưa ghi nhận thanh toán",
  amount_missing: "Thiếu số tiền",
  reference_missing: "Thiếu mã tham chiếu",
  reference_mismatch: "Sai mã tham chiếu",
  expired: "Hóa đơn đã hết hạn",
  expiry_missing: "Hóa đơn thiếu thời hạn",
  environment_invalid: "Môi trường không hợp lệ",
  environment_unconfigured: "Chưa cấu hình môi trường sandbox",
  state_invalid: "Trạng thái hóa đơn không hợp lệ",
  subscription_cancelled: "Gói đăng ký đã hủy",
  plan_superseded: "Gói đã bị thay thế",
  subscription_invalid: "Gói đăng ký không hợp lệ",
  rejected_over_refund: "Hoàn phí vượt số đã trả — bị từ chối",
  ignored_unknown_invoice: "Không tìm thấy hóa đơn",
  ignored_unknown_type: "Loại sự kiện không hỗ trợ",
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

const initialForm = (): EventForm => ({
  eventId: newIdempotencyKey("evt"),
  type: "invoice.paid",
  invoiceId: "",
  reference: "",
  amount: "",
  reason: "",
});

export default function BillingOperationsSection({
  canManage,
  onProcessed,
  tenantId = "",
  invoiceId = "",
  reconciliationId = "",
  clearReconciliationHref,
}: {
  canManage: boolean;
  onProcessed?: () => void;
  tenantId?: string;
  invoiceId?: string;
  reconciliationId?: string;
  clearReconciliationHref?: string;
}) {
  const [statusFilter, setStatusFilter] = useState("");
  const [eventOpen, setEventOpen] = useState(false);
  const [form, setForm] = useState<EventForm>(initialForm);
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<keyof EventForm, string>>>({});
  const [apiError, setApiError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [lastOutcome, setLastOutcome] = useState<string | null>(null);

  const params = useMemo(() => {
    const filters: Record<string, string> = {};
    if (statusFilter) filters.status = statusFilter;
    if (tenantId.trim()) filters.tenant_id = tenantId.trim();
    if (invoiceId.trim()) filters.platform_invoice_id = invoiceId.trim();
    if (reconciliationId.trim()) filters.reconciliation_id = reconciliationId.trim();
    return Object.keys(filters).length ? filters : undefined;
  }, [statusFilter, tenantId, invoiceId, reconciliationId]);
  const reconciliationQuery = useQuery({
    queryKey: ["superadmin", "billing", "reconciliation", params ?? {}],
    queryFn: async () =>
      unwrapList<ReconciliationCase>(
        (
          await api.get(superadminEndpoint("billing/reconciliation"), {
            params,
          })
        ).data,
      ),
  });

  const openEventModal = () => {
    setForm(initialForm());
    setFieldErrors({});
    setApiError(null);
    setLastOutcome(null);
    setEventOpen(true);
  };

  const update = <K extends keyof EventForm>(key: K, value: EventForm[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setFieldErrors((prev) => ({ ...prev, [key]: undefined }));
    setApiError(null);
  };

  const submitEvent = async () => {
    if (saving) return;
    const errors: Partial<Record<keyof EventForm, string>> = {};
    if (!form.eventId.trim()) errors.eventId = "Vui lòng nhập mã sự kiện.";
    if (!form.type) errors.type = "Vui lòng chọn loại sự kiện.";
    if (!form.invoiceId.trim() && !form.reference.trim()) {
      errors.reference = "Cần nhập mã hóa đơn hoặc mã tham chiếu.";
    }
    if (form.invoiceId.trim() && !/^\d+$/.test(form.invoiceId.trim())) {
      errors.invoiceId = "Mã hóa đơn phải là số.";
    }
    if (!form.amount.trim() || !Number.isFinite(Number(form.amount)) || Number(form.amount) <= 0) {
      errors.amount = "Số tiền phải là số lớn hơn 0.";
    }
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    const payload: Record<string, unknown> = {
      amount: form.amount.trim(),
      environment: "sandbox",
    };
    if (form.invoiceId.trim()) payload.invoice_id = Number(form.invoiceId.trim());
    if (form.reference.trim()) payload.reference = form.reference.trim();
    if (form.reason.trim()) payload.reason = form.reason.trim();

    setSaving(true);
    setApiError(null);
    try {
      const response = await api.post(superadminEndpoint("billing/sepay-sandbox/events"), {
        event_id: form.eventId.trim(),
        type: form.type,
        payload,
      });
      const data = unwrapData<{ outcome?: string | null } | null>(response.data);
      const outcome = data?.outcome?.trim() || "processed";
      setLastOutcome(outcome);
      toast.success(`Đã gửi sự kiện sandbox: ${OUTCOME_LABELS[outcome] ?? outcome}`);
      void reconciliationQuery.refetch();
      onProcessed?.();
    } catch (error: unknown) {
      const apiFields = getApiFieldErrors(error);
      setFieldErrors({
        eventId: firstFieldError(apiFields, "event_id"),
        type: firstFieldError(apiFields, "type"),
        invoiceId: firstFieldError(apiFields, "payload"),
        amount: firstFieldError(apiFields, "payload"),
      });
      const message = describeMutationError(error, "Không thể gửi sự kiện thanh toán sandbox.");
      setApiError(message);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Panel
        title="Đối soát & sự kiện thanh toán sandbox"
        description="Nguồn: GET /superadmin/billing/reconciliation và POST /superadmin/billing/sepay-sandbox/events. Sự kiện trùng/sai thứ tự được backend chống ghi tiền hai lần."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {canManage ? (
              <button
                type="button"
                onClick={openEventModal}
                className={cn(SA_BTN, "min-h-9 px-3 text-xs", SA_FOCUS)}
              >
                <Send className="h-3.5 w-3.5" aria-hidden="true" /> Gửi sự kiện sandbox
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => void reconciliationQuery.refetch()}
              disabled={reconciliationQuery.isFetching}
              className={cn(SA_BTN_SECONDARY, "min-h-9 px-3 text-xs", SA_FOCUS)}
            >
              <RefreshCw
                className={cn(
                  "h-3.5 w-3.5",
                  reconciliationQuery.isFetching && "motion-safe:animate-spin",
                )}
                aria-hidden="true"
              />
              Làm mới
            </button>
          </div>
        }
      >
        {invoiceId || tenantId || reconciliationId ? (
          <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
            {invoiceId ? <span>Hóa đơn #{invoiceId}</span> : null}
            {tenantId ? <span className="break-all">Cửa hàng {tenantId}</span> : null}
            {reconciliationId ? <span className="font-mono">Vụ đối soát #{reconciliationId}</span> : null}
            {reconciliationId && clearReconciliationHref ? (
              <Link href={clearReconciliationHref} className={cn("inline-flex min-h-9 items-center gap-1 text-[var(--sa-accent)] hover:underline", SA_FOCUS)}>
                <X className="h-3.5 w-3.5" aria-hidden="true" /> Bỏ lọc vụ đối soát
              </Link>
            ) : null}
          </div>
        ) : null}
        <div className="mb-4 sm:w-56">
          <label htmlFor="billing-reconciliation-status" className={SA_LABEL}>
            Trạng thái đối soát
          </label>
          <select
            id="billing-reconciliation-status"
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            className={cn(SA_SELECT, "mt-1.5", SA_FOCUS)}
          >
            <option value="">Tất cả</option>
            <option value="open">Đang mở</option>
            <option value="resolved">Đã xử lý</option>
          </select>
        </div>

        {reconciliationQuery.isLoading ? (
          <LoadingBlock label="Đang tải dữ liệu đối soát…" />
        ) : reconciliationQuery.isError ? (
          <ErrorBlock
            error={reconciliationQuery.error}
            title="Không tải được dữ liệu đối soát"
            onRetry={() => void reconciliationQuery.refetch()}
            retrying={reconciliationQuery.isFetching}
          />
        ) : (reconciliationQuery.data ?? []).length === 0 ? (
          <EmptyBlock>Chưa có bản ghi đối soát nào.</EmptyBlock>
        ) : (
          <ul className="space-y-2">
            {(reconciliationQuery.data ?? []).map((item) => (
              <li
                key={String(item.id ?? item.event_id ?? "")}
                className="rounded-lg border border-[var(--sa-border)] bg-[var(--sa-panel-raised)] px-3 py-2 text-xs"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge status={item.status || "open"} />
                  <span className="font-semibold">{item.issue || "Vấn đề"}</span>
                  <span className={cn(SA_MUTED)}>
                    {item.provider || "sepay_sandbox"} · {item.event_id || "—"}
                  </span>
                  {item.platform_invoice_id ? (
                    <PlatformInvoiceLink invoiceId={item.platform_invoice_id} tenantId={item.tenant_id} prefix="Hóa đơn #" />
                  ) : null}
                  {item.tenant_id ? (
                    <span className="font-mono">Shop {item.tenant_id}</span>
                  ) : null}
                </div>
                <p className={cn("mt-1", SA_MUTED)}>
                  Tham chiếu: {item.invoice_reference || "—"} · Mong đợi:{" "}
                  {formatMoney(Number(item.expected_amount ?? 0))} · Nhận:{" "}
                  {formatMoney(Number(item.received_amount ?? 0))} · Tạo:{" "}
                  {dateTime(item.created_at)}
                  {item.resolved_at ? ` · Xử lý: ${dateTime(item.resolved_at)}` : ""}
                </p>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      {eventOpen ? (
        <Modal
          title="Gửi sự kiện thanh toán sandbox"
          description="Mô phỏng webhook SePay SaaS trong môi trường sandbox; mọi payload ghi rõ environment=sandbox và được backend xác thực/chống trùng."
          onClose={() => setEventOpen(false)}
          wide
        >
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <SaField
                htmlFor="sandbox-event-id"
                label="Mã sự kiện (event_id) *"
                error={fieldErrors.eventId}
              >
                <input
                  id="sandbox-event-id"
                  value={form.eventId}
                  onChange={(event) => update("eventId", event.target.value)}
                  aria-invalid={fieldErrors.eventId ? true : undefined}
                  className={cn(SA_INPUT, "mt-1.5 font-mono", SA_FOCUS)}
                />
              </SaField>
              <SaField
                htmlFor="sandbox-event-type"
                label="Loại sự kiện *"
                error={fieldErrors.type}
              >
                <select
                  id="sandbox-event-type"
                  value={form.type}
                  onChange={(event) => update("type", event.target.value)}
                  className={cn(SA_SELECT, "mt-1.5", SA_FOCUS)}
                >
                  {EVENT_TYPES.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </SaField>
              <SaField
                htmlFor="sandbox-event-invoice"
                label="Mã hóa đơn (invoice_id)"
                error={fieldErrors.invoiceId}
              >
                <input
                  id="sandbox-event-invoice"
                  type="number"
                  min="1"
                  value={form.invoiceId}
                  onChange={(event) => update("invoiceId", event.target.value)}
                  aria-invalid={fieldErrors.invoiceId ? true : undefined}
                  className={cn(SA_INPUT, "mt-1.5", SA_FOCUS)}
                />
              </SaField>
              <SaField
                htmlFor="sandbox-event-reference"
                label="Mã tham chiếu (reference)"
                error={fieldErrors.reference}
              >
                <input
                  id="sandbox-event-reference"
                  value={form.reference}
                  onChange={(event) => update("reference", event.target.value)}
                  aria-invalid={fieldErrors.reference ? true : undefined}
                  placeholder="INV-..."
                  className={cn(SA_INPUT, "mt-1.5 font-mono", SA_FOCUS)}
                />
              </SaField>
              <SaField
                htmlFor="sandbox-event-amount"
                label="Số tiền (VNĐ) *"
                error={fieldErrors.amount}
              >
                <input
                  id="sandbox-event-amount"
                  type="number"
                  min="1"
                  step="0.01"
                  value={form.amount}
                  onChange={(event) => update("amount", event.target.value)}
                  aria-invalid={fieldErrors.amount ? true : undefined}
                  className={cn(SA_INPUT, "mt-1.5", SA_FOCUS)}
                />
              </SaField>
              <SaField htmlFor="sandbox-event-environment" label="Môi trường">
                <input
                  id="sandbox-event-environment"
                  value="sandbox"
                  readOnly
                  disabled
                  className={cn(SA_INPUT, "mt-1.5", SA_FOCUS)}
                />
              </SaField>
            </div>
            <SaField htmlFor="sandbox-event-reason" label="Lý do hoàn phí (nếu có)">
              <input
                id="sandbox-event-reason"
                value={form.reason}
                onChange={(event) => update("reason", event.target.value)}
                className={cn(SA_INPUT, "mt-1.5", SA_FOCUS)}
              />
            </SaField>

            {lastOutcome ? (
              <Notice
                tone={lastOutcome === "processed" ? "success" : "warning"}
                title={`Kết quả backend: ${lastOutcome}`}
                role="status"
              >
                {OUTCOME_LABELS[lastOutcome] ?? lastOutcome}
              </Notice>
            ) : null}
            {apiError ? (
              <Notice tone="danger" role="alert">
                {apiError}
              </Notice>
            ) : null}

            <div className="flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => setEventOpen(false)}
                className={cn(SA_BTN_SECONDARY, SA_FOCUS)}
              >
                Đóng
              </button>
              <button
                type="button"
                onClick={() => void submitEvent()}
                disabled={saving}
                className={cn(SA_BTN, SA_FOCUS)}
              >
                {saving ? "Đang gửi sự kiện…" : "Gửi sự kiện sandbox"}
              </button>
            </div>
          </div>
        </Modal>
      ) : null}
    </>
  );
}
