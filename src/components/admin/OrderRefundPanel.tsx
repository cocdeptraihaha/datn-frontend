"use client";

import { useState } from "react";
import Link from "next/link";
import { Loader2, ReceiptText, RotateCcw, X } from "lucide-react";
import { toast } from "sonner";
import { ModalOverlay } from "@/components/ui/ModalOverlay";
import api from "@/lib/api";
import { unwrapEntity, unwrapMessage } from "@/lib/apiEnvelope";
import { formatMoney, parseVndAmount } from "@/lib/format";
import {
  getApiErrorMessage,
  getFieldError,
  refundAmountDong,
  refundStatusLabel,
  useOptionalAdminAccess,
  type OrderRefundRow,
  type RefundOrderLike,
} from "@/components/admin/paymentOperations";

const buttonClass =
  "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-card)] px-3 py-2 text-xs font-semibold text-[var(--app-card-foreground)] transition-colors hover:bg-[var(--app-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] disabled:cursor-not-allowed disabled:opacity-50";

const primaryButtonClass =
  "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-[var(--app-primary)] px-3 py-2 text-xs font-semibold text-[var(--app-primary-foreground)] shadow-sm transition-colors hover:bg-[var(--app-primary-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] disabled:cursor-not-allowed disabled:opacity-50";

type FieldErrors = {
  amount?: string;
  reason?: string;
  return_id?: string;
  form?: string;
};

export default function OrderRefundPanel({ order }: { order: RefundOrderLike }) {
  return <OrderRefundPanelContent key={order.id} order={order} />;
}

function OrderRefundPanelContent({ order }: { order: RefundOrderLike }) {
  const access = useOptionalAdminAccess();
  const canView = access?.can("orders.view") ?? false;
  const canRequest = access?.can("orders.update_status") ?? false;

  const providedRefunds = Array.isArray(order.refunds) ? order.refunds : [];
  const [localRefunds, setLocalRefunds] = useState<OrderRefundRow[] | null>(null);
  const refunds = localRefunds ?? providedRefunds;

  const [open, setOpen] = useState(false);
  const [amountInput, setAmountInput] = useState("");
  const [reason, setReason] = useState("");
  const [returnId, setReturnId] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [submitting, setSubmitting] = useState(false);

  if (!access || !canView) return null;

  const maxAmount = Number(order.grand_total ?? 0);
  const paid = order.financial_status === "paid";
  const returns = Array.isArray(order.returns) ? order.returns : [];

  const openDialog = () => {
    setAmountInput(maxAmount > 0 ? maxAmount.toLocaleString("vi-VN") : "");
    setReason("");
    setReturnId("");
    setFieldErrors({});
    setOpen(true);
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (submitting) return;

    const errors: FieldErrors = {};
    const parsedAmount = parseVndAmount(amountInput);
    if (parsedAmount === null || parsedAmount <= 0) {
      errors.amount = "Số tiền phải là số nguyên VND lớn hơn 0.";
    } else if (maxAmount > 0 && parsedAmount > maxAmount) {
      errors.amount = `Số tiền không được vượt quá ${formatMoney(maxAmount)}.`;
    }

    const trimmedReason = reason.trim();
    if (!trimmedReason) {
      errors.reason = "Vui lòng nhập lý do hoàn tiền.";
    }

    let parsedReturnId: number | undefined;
    if (returnId.trim()) {
      const candidate = Number(returnId.trim());
      if (!Number.isSafeInteger(candidate) || candidate <= 0) {
        errors.return_id = "Mã đơn trả hàng phải là số nguyên dương.";
      } else {
        parsedReturnId = candidate;
      }
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setSubmitting(true);
    setFieldErrors({});
    const payload: { amount: number; reason: string; return_id?: number } = {
      amount: parsedAmount as number,
      reason: trimmedReason,
    };
    if (parsedReturnId !== undefined) payload.return_id = parsedReturnId;

    try {
      const response = await api.post(`/admin/orders/${order.id}/refunds`, payload);
      const saved = unwrapEntity<OrderRefundRow>(response.data);
      const nextRow: OrderRefundRow =
        saved && typeof saved.id === "number"
          ? saved
          : {
              id: -Date.now(),
              amount: payload.amount,
              reason: payload.reason,
              status: "pending",
              return_id: payload.return_id ?? null,
            };
      setLocalRefunds((current) => [
        nextRow,
        ...(current ?? providedRefunds).filter((row) => row.id !== nextRow.id),
      ]);
      toast.success(unwrapMessage(response.data) || "Đã gửi yêu cầu hoàn tiền.");
      setOpen(false);
    } catch (submitError: unknown) {
      console.error("[order-refund] request error", submitError);
      const mapped: FieldErrors = {
        amount:
          getFieldError(submitError, "amount") ??
          getFieldError(submitError, "amount_dong"),
        reason: getFieldError(submitError, "reason"),
        return_id: getFieldError(submitError, "return_id"),
      };
      if (!mapped.amount && !mapped.reason && !mapped.return_id) {
        mapped.form = getApiErrorMessage(submitError, "Không thể gửi yêu cầu hoàn tiền.");
      }
      setFieldErrors(mapped);
      toast.error(
        mapped.amount ??
          mapped.reason ??
          mapped.return_id ??
          mapped.form ??
          "Không thể gửi yêu cầu hoàn tiền.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      className="rounded-xl border border-[var(--app-border)] bg-[var(--app-card)] p-4 text-[var(--app-card-foreground)]"
      aria-labelledby={`order-refund-title-${order.id}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4
          id={`order-refund-title-${order.id}`}
          className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[var(--app-muted-foreground)]"
        >
          <RotateCcw className="h-3.5 w-3.5 text-[var(--app-primary)]" />
          Hoàn tiền
        </h4>
        <Link
          href="/admin/payments/refunds"
          className="inline-flex min-h-10 items-center gap-1.5 rounded text-xs font-semibold text-[var(--app-accent-foreground)] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]"
        >
          <ReceiptText className="h-3.5 w-3.5" />
          Danh sách hoàn tiền
        </Link>
      </div>

      {canRequest && paid ? (
        <div className="mt-3">
          <button type="button" onClick={openDialog} className={primaryButtonClass}>
            <RotateCcw className="h-3.5 w-3.5" />
            Yêu cầu hoàn tiền
          </button>
        </div>
      ) : null}

      {refunds.length > 0 ? (
        <ul className="mt-3 space-y-2">
          {refunds.map((row, index) => (
            <li
              key={row.id ?? `refund-${index}`}
              className="rounded-lg border border-[var(--app-border)] bg-[var(--app-muted)] px-3 py-2 text-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold tabular-nums">
                  {formatMoney(refundAmountDong(row))}
                </span>
                <span className="text-[var(--app-muted-foreground)]">
                  {refundStatusLabel(row.status)}
                </span>
              </div>
              {row.reason ? (
                <p className="mt-1 text-[var(--app-muted-foreground)]">{row.reason}</p>
              ) : null}
              {row.reference ? (
                <p className="mt-0.5 text-[11px] text-[var(--app-muted-foreground)]">
                  Mã chứng từ: {row.reference}
                </p>
              ) : null}
              {row.rejection_reason ? (
                <p className="mt-0.5 text-[11px] text-[var(--app-danger)]">
                  Lý do từ chối: {row.rejection_reason}
                </p>
              ) : null}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-xs text-[var(--app-muted-foreground)]">
          {paid
            ? "Chưa có yêu cầu hoàn tiền cho đơn này."
            : "Chỉ đơn đã thanh toán mới tạo được yêu cầu hoàn tiền."}
        </p>
      )}

      {open ? (
        <ModalOverlay
          onClose={() => {
            if (!submitting) setOpen(false);
          }}
          className="z-[70] bg-[var(--app-overlay)] backdrop-blur-sm"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby={`refund-request-title-${order.id}`}
            className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl border border-[var(--app-border)] bg-[var(--app-popover)] p-5 text-[var(--app-popover-foreground)] shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3
                  id={`refund-request-title-${order.id}`}
                  className="text-base font-bold text-[var(--app-popover-foreground)]"
                >
                  Yêu cầu hoàn tiền
                </h3>
                <p className="mt-1 text-xs text-[var(--app-muted-foreground)]">
                  Đơn {order.order_number || `#${order.id}`} · Tối đa {formatMoney(maxAmount)}
                </p>
              </div>
              <button
                type="button"
                aria-label="Đóng"
                onClick={() => {
                  if (!submitting) setOpen(false);
                }}
                className="rounded-lg p-1 text-[var(--app-muted-foreground)] hover:bg-[var(--app-muted)] hover:text-[var(--app-popover-foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={submit} noValidate className="mt-4 space-y-3">
              <div>
                <label
                  htmlFor={`refund-amount-${order.id}`}
                  className="mb-1 block text-xs font-bold uppercase text-[var(--app-popover-foreground)]"
                >
                  Số tiền hoàn (VND)
                </label>
                <input
                  id={`refund-amount-${order.id}`}
                  type="text"
                  inputMode="numeric"
                  value={amountInput}
                  onChange={(event) => setAmountInput(event.target.value)}
                  disabled={submitting}
                  aria-invalid={fieldErrors.amount ? true : undefined}
                  className="w-full rounded-lg border border-[var(--app-input)] bg-[var(--app-card)] px-3 py-2 text-sm font-semibold text-[var(--app-card-foreground)] focus:border-[var(--app-focus)] focus:outline-none focus:ring-2 focus:ring-[var(--app-focus)] disabled:opacity-60"
                />
                {fieldErrors.amount ? (
                  <p role="alert" className="mt-1 text-xs text-[var(--app-danger)]">
                    {fieldErrors.amount}
                  </p>
                ) : null}
              </div>

              <div>
                <label
                  htmlFor={`refund-reason-${order.id}`}
                  className="mb-1 block text-xs font-bold uppercase text-[var(--app-popover-foreground)]"
                >
                  Lý do hoàn tiền
                </label>
                <textarea
                  id={`refund-reason-${order.id}`}
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                  rows={3}
                  maxLength={500}
                  disabled={submitting}
                  aria-invalid={fieldErrors.reason ? true : undefined}
                  className="w-full rounded-lg border border-[var(--app-input)] bg-[var(--app-card)] px-3 py-2 text-sm text-[var(--app-card-foreground)] focus:border-[var(--app-focus)] focus:outline-none focus:ring-2 focus:ring-[var(--app-focus)] disabled:opacity-60"
                />
                {fieldErrors.reason ? (
                  <p role="alert" className="mt-1 text-xs text-[var(--app-danger)]">
                    {fieldErrors.reason}
                  </p>
                ) : null}
              </div>

              <div>
                {returns.length > 0 ? (
                  <>
                    <label
                      htmlFor={`refund-return-${order.id}`}
                      className="mb-1 block text-xs font-bold uppercase text-[var(--app-popover-foreground)]"
                    >
                      Liên kết trả hàng (tùy chọn)
                    </label>
                    <select
                      id={`refund-return-${order.id}`}
                      value={returnId}
                      onChange={(event) => setReturnId(event.target.value)}
                      disabled={submitting}
                      className="min-h-10 w-full rounded-lg border border-[var(--app-input)] bg-[var(--app-card)] px-3 py-2 text-sm text-[var(--app-card-foreground)] focus:border-[var(--app-focus)] focus:outline-none focus:ring-2 focus:ring-[var(--app-focus)] disabled:opacity-60"
                    >
                      <option value="">Không liên kết</option>
                      {returns.map((item) => (
                        <option key={item.id} value={String(item.id)}>
                          #{item.id}
                          {item.reason ? ` · ${item.reason}` : ""}
                        </option>
                      ))}
                    </select>
                  </>
                ) : (
                  <>
                    <label
                      htmlFor={`refund-return-${order.id}`}
                      className="mb-1 block text-xs font-bold uppercase text-[var(--app-popover-foreground)]"
                    >
                      Mã đơn trả hàng (tùy chọn)
                    </label>
                    <input
                      id={`refund-return-${order.id}`}
                      type="text"
                      inputMode="numeric"
                      value={returnId}
                      onChange={(event) => setReturnId(event.target.value)}
                      disabled={submitting}
                      aria-invalid={fieldErrors.return_id ? true : undefined}
                      className="w-full rounded-lg border border-[var(--app-input)] bg-[var(--app-card)] px-3 py-2 text-sm text-[var(--app-card-foreground)] focus:border-[var(--app-focus)] focus:outline-none focus:ring-2 focus:ring-[var(--app-focus)] disabled:opacity-60"
                    />
                  </>
                )}
                {fieldErrors.return_id ? (
                  <p role="alert" className="mt-1 text-xs text-[var(--app-danger)]">
                    {fieldErrors.return_id}
                  </p>
                ) : null}
              </div>

              {fieldErrors.form ? (
                <p role="alert" className="text-xs text-[var(--app-danger)]">
                  {fieldErrors.form}
                </p>
              ) : null}

              <div className="flex flex-col-reverse gap-2 border-t border-[var(--app-border)] pt-3 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  disabled={submitting}
                  className={buttonClass}
                >
                  Hủy
                </button>
                <button type="submit" disabled={submitting} className={primaryButtonClass}>
                  {submitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                  {submitting ? "Đang gửi…" : "Gửi yêu cầu"}
                </button>
              </div>
            </form>
          </div>
        </ModalOverlay>
      ) : null}
    </section>
  );
}
