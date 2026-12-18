"use client";

import { useState } from "react";
import { Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { ModalOverlay } from "@/components/ui/ModalOverlay";
import api from "@/lib/api";
import { unwrapMessage } from "@/lib/apiEnvelope";
import { formatMoney } from "@/lib/format";
import {
  getApiErrorMessage,
  getFieldError,
  refundAmountDong,
  type OrderRefundRow,
} from "@/components/admin/paymentOperations";

export type RefundActionKind = "reject" | "confirm";

type FieldErrors = {
  reason?: string;
  reference?: string;
  proof_note?: string;
  form?: string;
};

export default function RefundActionDialog({
  kind,
  refund,
  onClose,
  onSuccess,
}: {
  kind: RefundActionKind;
  refund: OrderRefundRow;
  onClose: () => void;
  onSuccess: () => void | Promise<void>;
}) {
  const [reason, setReason] = useState("");
  const [reference, setReference] = useState("");
  const [proofNote, setProofNote] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [submitting, setSubmitting] = useState(false);

  const isReject = kind === "reject";
  const title = isReject ? "Từ chối yêu cầu hoàn tiền" : "Xác nhận đã hoàn tiền";

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (submitting || typeof refund.id !== "number") return;

    const nextErrors: FieldErrors = {};
    if (isReject) {
      if (!reason.trim()) nextErrors.reason = "Vui lòng nhập lý do từ chối.";
    } else {
      if (!reference.trim()) nextErrors.reference = "Vui lòng nhập mã chứng từ hoàn tiền.";
      if (!proofNote.trim()) nextErrors.proof_note = "Vui lòng nhập ghi chú chứng từ hoàn tiền.";
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setSubmitting(true);
    setErrors({});
    try {
      const url = isReject
        ? `/admin/refunds/${refund.id}/reject`
        : `/admin/refunds/${refund.id}/confirm`;
      const payload = isReject
        ? { reason: reason.trim() }
        : { reference: reference.trim(), proof_note: proofNote.trim() };

      const response = await api.post(url, payload);
      toast.success(
        unwrapMessage(response.data) ||
          (isReject ? "Đã từ chối yêu cầu hoàn tiền." : "Đã xác nhận hoàn tiền."),
      );
      await onSuccess();
      onClose();
    } catch (submitError: unknown) {
      console.error("[admin-refunds] action error", submitError);
      const mapped: FieldErrors = isReject
        ? { reason: getFieldError(submitError, "reason") }
        : {
            reference: getFieldError(submitError, "reference"),
            proof_note: getFieldError(submitError, "proof_note"),
          };
      if (!mapped.reason && !mapped.reference && !mapped.proof_note) {
        mapped.form = getApiErrorMessage(
          submitError,
          isReject ? "Không thể từ chối yêu cầu hoàn tiền." : "Không thể xác nhận hoàn tiền.",
        );
      }
      setErrors(mapped);
      toast.error(
        mapped.reason ??
          mapped.reference ??
          mapped.proof_note ??
          mapped.form ??
          "Không thể xử lý yêu cầu hoàn tiền.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalOverlay
      onClose={() => {
        if (!submitting) onClose();
      }}
      className="z-[70] bg-[var(--app-overlay)] backdrop-blur-sm"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="refund-action-title"
        className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl border border-[var(--app-border)] bg-[var(--app-popover)] p-5 text-[var(--app-popover-foreground)] shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3
              id="refund-action-title"
              className="text-base font-bold text-[var(--app-popover-foreground)]"
            >
              {title}
            </h3>
            <p className="mt-1 text-xs text-[var(--app-muted-foreground)]">
              {formatMoney(refundAmountDong(refund))}
              {refund.order_number
                ? ` · Đơn ${refund.order_number}`
                : refund.order_id
                  ? ` · Đơn #${refund.order_id}`
                  : ""}
            </p>
          </div>
          <button
            type="button"
            aria-label="Đóng"
            onClick={() => {
              if (!submitting) onClose();
            }}
            className="rounded-lg p-1 text-[var(--app-muted-foreground)] hover:bg-[var(--app-muted)] hover:text-[var(--app-popover-foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={submit} noValidate className="mt-4 space-y-3">
          {isReject ? (
            <div>
              <label
                htmlFor="refund-reject-reason"
                className="mb-1 block text-xs font-bold uppercase text-[var(--app-popover-foreground)]"
              >
                Lý do từ chối
              </label>
              <textarea
                id="refund-reject-reason"
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                rows={3}
                maxLength={500}
                disabled={submitting}
                aria-invalid={errors.reason ? true : undefined}
                className="w-full rounded-lg border border-[var(--app-input)] bg-[var(--app-card)] px-3 py-2 text-sm text-[var(--app-card-foreground)] focus:border-[var(--app-focus)] focus:outline-none focus:ring-2 focus:ring-[var(--app-focus)] disabled:opacity-60"
              />
              {errors.reason ? (
                <p role="alert" className="mt-1 text-xs text-[var(--app-danger)]">
                  {errors.reason}
                </p>
              ) : null}
            </div>
          ) : (
            <>
              <div>
                <label
                  htmlFor="refund-confirm-reference"
                  className="mb-1 block text-xs font-bold uppercase text-[var(--app-popover-foreground)]"
                >
                  Mã chứng từ hoàn tiền
                </label>
                <input
                  id="refund-confirm-reference"
                  type="text"
                  value={reference}
                  onChange={(event) => setReference(event.target.value)}
                  maxLength={120}
                  disabled={submitting}
                  aria-invalid={errors.reference ? true : undefined}
                  className="w-full rounded-lg border border-[var(--app-input)] bg-[var(--app-card)] px-3 py-2 text-sm text-[var(--app-card-foreground)] focus:border-[var(--app-focus)] focus:outline-none focus:ring-2 focus:ring-[var(--app-focus)] disabled:opacity-60"
                />
                {errors.reference ? (
                  <p role="alert" className="mt-1 text-xs text-[var(--app-danger)]">
                    {errors.reference}
                  </p>
                ) : null}
              </div>
              <div>
                <label
                  htmlFor="refund-confirm-proof-note"
                  className="mb-1 block text-xs font-bold uppercase text-[var(--app-popover-foreground)]"
                >
                  Ghi chú chứng từ
                </label>
                <textarea
                  id="refund-confirm-proof-note"
                  value={proofNote}
                  onChange={(event) => setProofNote(event.target.value)}
                  rows={3}
                  maxLength={500}
                  disabled={submitting}
                  aria-invalid={errors.proof_note ? true : undefined}
                  className="w-full rounded-lg border border-[var(--app-input)] bg-[var(--app-card)] px-3 py-2 text-sm text-[var(--app-card-foreground)] focus:border-[var(--app-focus)] focus:outline-none focus:ring-2 focus:ring-[var(--app-focus)] disabled:opacity-60"
                />
                {errors.proof_note ? (
                  <p role="alert" className="mt-1 text-xs text-[var(--app-danger)]">
                    {errors.proof_note}
                  </p>
                ) : null}
              </div>
            </>
          )}

          {errors.form ? (
            <p role="alert" className="text-xs text-[var(--app-danger)]">
              {errors.form}
            </p>
          ) : null}

          <div className="flex flex-col-reverse gap-2 border-t border-[var(--app-border)] pt-3 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="inline-flex min-h-10 items-center justify-center rounded-lg border border-[var(--app-border)] bg-[var(--app-card)] px-3 py-2 text-xs font-semibold text-[var(--app-card-foreground)] hover:bg-[var(--app-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] disabled:opacity-50"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={submitting}
              className={
                isReject
                  ? "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] px-3 py-2 text-xs font-semibold text-[var(--app-danger)] hover:border-[var(--app-danger)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] disabled:opacity-50"
                  : "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-[var(--app-primary)] px-3 py-2 text-xs font-semibold text-[var(--app-primary-foreground)] shadow-sm hover:bg-[var(--app-primary-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] disabled:opacity-50"
              }
            >
              {submitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
              {submitting ? "Đang xử lý…" : isReject ? "Từ chối" : "Xác nhận đã hoàn"}
            </button>
          </div>
        </form>
      </div>
    </ModalOverlay>
  );
}
