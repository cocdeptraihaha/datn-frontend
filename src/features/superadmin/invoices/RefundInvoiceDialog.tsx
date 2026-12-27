"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import api from "@/lib/api";
import { toast } from "sonner";
import {
  describeMutationError,
  firstFieldError,
  getApiFieldErrors,
} from "@/lib/superadmin/api";
import { superadminEndpoint } from "@/lib/superadmin/contract";
import { newIdempotencyKey } from "@/lib/superadmin/idempotency";
import {
  FieldError,
  Modal,
  Notice,
  SA_BTN,
  SA_BTN_SECONDARY,
  SA_FOCUS,
  SA_INPUT,
  SA_LABEL,
} from "@/components/superadmin/ui";
import { cn } from "@/lib/utils";
import { formatAmount } from "./format";
import type { InvoiceRow } from "./types";

export default function RefundInvoiceDialog({
  invoice,
  onClose,
  onDone,
}: {
  invoice: InvoiceRow;
  onClose: () => void;
  onDone: () => void;
}) {
  const remaining = Math.max(0, Number(invoice.amount || 0) - Number(invoice.refunded_amount || 0));
  const [amount, setAmount] = useState(String(remaining));
  const [reason, setReason] = useState("");
  const [idempotencyKey] = useState(() => newIdempotencyKey("refund"));
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{ amount?: string; reason?: string }>({});
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (busy) return;
    const numericAmount = Number(amount);
    const errors: { amount?: string; reason?: string } = {};
    if (!amount.trim() || !Number.isFinite(numericAmount) || numericAmount <= 0) {
      errors.amount = "Số tiền hoàn phải lớn hơn 0.";
    } else if (numericAmount > remaining) {
      errors.amount = `Không vượt quá ${remaining.toLocaleString("vi-VN")} đ còn lại.`;
    }
    if (!reason.trim()) errors.reason = "Vui lòng nhập lý do hoàn phí.";
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;
    setBusy(true);
    setError(null);
    try {
      await api.post(`${superadminEndpoint("invoices", invoice.id)}/refund`, {
        amount: numericAmount,
        reason: reason.trim(),
        idempotency_key: idempotencyKey || undefined,
      });
      toast.success("Đã ghi nhận hoàn phí thử nghiệm.");
      onDone();
    } catch (caught: unknown) {
      const apiFieldErrors = getApiFieldErrors(caught);
      setFieldErrors({
        amount: firstFieldError(apiFieldErrors, "amount") || firstFieldError(apiFieldErrors, "invoice"),
        reason: firstFieldError(apiFieldErrors, "reason"),
      });
      const message = describeMutationError(caught, "Hoàn phí thất bại.");
      setError(message);
      toast.error(message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      title={`Ghi nhận hoàn phí hóa đơn ${invoice.invoice_number || `#${invoice.id}`}`}
      description={`Cửa hàng: ${invoice.tenant?.name || "Chưa gắn cửa hàng"} · Đã trả: ${formatAmount(invoice.amount)}${invoice.refunded_amount ? ` · Đã hoàn: ${formatAmount(invoice.refunded_amount)}` : ""}`}
      onClose={onClose}
      busy={busy}
    >
      <div className="space-y-4">
        <Notice>Chỉ ghi nhận mô phỏng, không chuyển tiền thật.</Notice>
        <div>
          <label htmlFor="refund-amount" className={SA_LABEL}>Số tiền hoàn (VNĐ) *</label>
          <input
            id="refund-amount"
            type="number"
            min="1"
            value={amount}
            onChange={(event) => {
              setAmount(event.target.value);
              setFieldErrors((prev) => ({ ...prev, amount: undefined }));
            }}
            aria-invalid={fieldErrors.amount ? true : undefined}
            className={cn(SA_INPUT, "mt-1.5", SA_FOCUS)}
          />
          <FieldError id="refund-amount-error" message={fieldErrors.amount} />
        </div>
        <div>
          <label htmlFor="refund-reason" className={SA_LABEL}>Lý do hoàn phí *</label>
          <textarea
            id="refund-reason"
            value={reason}
            onChange={(event) => {
              setReason(event.target.value);
              setFieldErrors((prev) => ({ ...prev, reason: undefined }));
            }}
            rows={3}
            aria-invalid={fieldErrors.reason ? true : undefined}
            className={cn(SA_INPUT, "mt-1.5 h-auto py-2", SA_FOCUS)}
          />
          <FieldError id="refund-reason-error" message={fieldErrors.reason} />
        </div>
        {error ? <Notice tone="danger" role="alert">{error}</Notice> : null}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} disabled={busy} className={cn(SA_BTN_SECONDARY, SA_FOCUS)}>
            Hủy
          </button>
          <button type="button" onClick={() => void submit()} disabled={busy} className={cn(SA_BTN, SA_FOCUS)}>
            {busy ? <Loader2 className="h-4 w-4 motion-safe:animate-spin" aria-hidden="true" /> : null}
            {busy ? "Đang ghi nhận…" : "Xác nhận hoàn phí"}
          </button>
        </div>
      </div>
    </Modal>
  );
}
