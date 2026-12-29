"use client";

import OrderNumberLink from "@/components/admin/OrderNumberLink";
import { RefundRecordLink, adminRefundHref } from "@/components/admin/RefundRecordLinks";
import Link from "next/link";
import { ExternalLink, Loader2 } from "lucide-react";
import {
  afterSaleOrderHref,
  isAfterSaleLinkedRefund,
  refundAmountDong,
  refundRecipientMissing,
  refundStatusLabel,
  type OrderRefundRow,
} from "@/components/admin/paymentOperations";
import type { RefundActionKind } from "@/components/admin/RefundActionDialog";
import { formatDateTime, formatMoney } from "@/lib/format";

const statusTone = (status: string | undefined) => {
  const normalized = String(status ?? "").toLowerCase();
  if (normalized === "rejected") {
    return "border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] text-[var(--app-danger)]";
  }
  if (["confirmed", "refunded", "completed"].includes(normalized)) {
    return "border-[var(--app-success-border)] bg-[var(--app-success-bg)] text-[var(--app-success)]";
  }
  if (normalized === "approved") {
    return "border-[var(--app-info-border)] bg-[var(--app-info-bg)] text-[var(--app-info)]";
  }
  return "border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] text-[var(--app-warning)]";
};

const actionButtonClass =
  "inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-card)] px-3 py-2 text-xs font-semibold text-[var(--app-card-foreground)] transition-colors hover:bg-[var(--app-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] disabled:cursor-not-allowed disabled:opacity-50";

const primaryButtonClass =
  "inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg bg-[var(--app-primary)] px-3 py-2 text-xs font-semibold text-[var(--app-primary-foreground)] shadow-sm transition-colors hover:bg-[var(--app-primary-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] disabled:cursor-not-allowed disabled:opacity-50";

const dangerButtonClass =
  "inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg border border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] px-3 py-2 text-xs font-semibold text-[var(--app-danger)] transition-colors hover:border-[var(--app-danger)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] disabled:cursor-not-allowed disabled:opacity-50";

type RefundRequestRowProps = {
  row: OrderRefundRow;
  isOwner: boolean;
  embedded?: boolean;
  tenantId?: string;
  isDetail?: boolean;
  busyId: number | null;
  onApprove: (row: OrderRefundRow) => void;
  onResend?: (row: OrderRefundRow) => void;
  resendingId?: number | null;
  onAction: (kind: RefundActionKind, row: OrderRefundRow) => void;
};

export default function RefundRequestRow({
  row,
  isOwner,
  embedded = false,
  tenantId,
  isDetail = false,
  busyId,
  onApprove,
  onResend,
  resendingId,
  onAction,
}: RefundRequestRowProps) {
  const status = String(row.status ?? "").toLowerCase();
  const pending = status === "pending" || status === "requested";
  const approved = status === "approved";
  const busy = busyId === row.id && resendingId !== row.id;
  const linkedAfterSale = isAfterSaleLinkedRefund(row);
  const cancellationRefund = row.is_cancellation_refund === true;
  const recipientMissing = refundRecipientMissing(row);
  const showRecipientStatus = cancellationRefund && row.recipient_required === true;
  const detailHref = !isDetail && tenantId && showRecipientStatus
    ? adminRefundHref(row.id, tenantId)
    : null;

  const resendButton = isOwner && onResend && row.can_resend_recipient_link === true ? (
    <button type="button" onClick={() => onResend(row)} disabled={busyId !== null} className={actionButtonClass}>
      {resendingId === row.id ? "Đang gửi…" : "Gửi lại email nhận hoàn tiền"}
    </button>
  ) : null;

  return (
    <article
      data-testid={row.id ? `refund-row-${row.id}` : undefined}
      className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:justify-between sm:gap-4 sm:p-5"
    >
      <div className="min-w-0 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-semibold tabular-nums text-[var(--app-card-foreground)]">
            {formatMoney(refundAmountDong(row))}
          </span>
          <span
            className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold ${statusTone(row.status)}`}
          >
            {refundStatusLabel(row.status)}
          </span>
          {cancellationRefund && <span className="inline-flex rounded-full border border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] px-2 py-0.5 text-[11px] font-semibold text-[var(--app-warning)]">Nghĩa vụ hoàn tiền do hủy đơn</span>}
          {showRecipientStatus && (
            <span className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold ${recipientMissing ? statusTone("pending") : statusTone("confirmed")}`}>
              {recipientMissing ? "Chờ khách cung cấp thông tin nhận tiền" : "Đã có thông tin nhận tiền"}
            </span>
          )}
          {linkedAfterSale ? (
            <span className="inline-flex rounded-full border border-[var(--app-info-border)] bg-[var(--app-info-bg)] px-2 py-0.5 text-[11px] font-semibold text-[var(--app-info)]">
              Từ đổi trả / hoàn tiền
            </span>
          ) : null}
        </div>
        <p className="text-xs text-[var(--app-muted-foreground)]">
          <OrderNumberLink orderId={row.order_id} orderNumber={row.order_number} fallback="Không gắn đơn" prefix="Đơn " />
          {row.return_id ? ` · Trả hàng #${row.return_id}` : ""}
          {row.created_at ? ` · ${formatDateTime(row.created_at)}` : ""}
        </p>
        {embedded && <RefundRecordLink refundId={row.id} label={row.id ? `Mở hồ sơ hoàn tiền #${row.id}` : undefined} className="text-xs" />}
        {detailHref && (
          <Link href={detailHref} prefetch={false} className="text-xs font-semibold text-[var(--app-primary)] underline">
            Xem hồ sơ hoàn tiền
          </Link>
        )}
        {row.reason ? (
          <p className="text-sm text-[var(--app-card-foreground)]">
            {row.reason}
          </p>
        ) : null}
        {row.reference ? (
          <p className="text-xs text-[var(--app-muted-foreground)]">
            Mã chứng từ: <span className="font-mono">{row.reference}</span>
          </p>
        ) : null}
        {row.proof_note ? (
          <p className="text-xs text-[var(--app-muted-foreground)]">
            Chứng từ: {row.proof_note}
          </p>
        ) : null}
        {row.rejection_reason ? (
          <p className="text-xs text-[var(--app-danger)]">
            Lý do từ chối: {row.rejection_reason}
          </p>
        ) : null}
      </div>

      {linkedAfterSale ? (
        <div className="flex shrink-0 flex-wrap gap-2 sm:justify-end">
          {resendButton}
          <Link
            href={afterSaleOrderHref(row.order_id)}
            className={actionButtonClass}
          >
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            Xem yêu cầu đổi trả
          </Link>
        </div>
      ) : isOwner && (pending || approved) ? (
        <div className="flex flex-wrap gap-2 sm:justify-end">
          {resendButton}
          {pending ? (
            <>
              <button
                type="button"
                onClick={() => onApprove(row)}
                disabled={busyId !== null || recipientMissing}
                className={primaryButtonClass}
              >
                {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                {busy ? "Đang duyệt…" : "Duyệt"}
              </button>
              {!cancellationRefund && (
                <button
                  type="button"
                  onClick={() => onAction("reject", row)}
                  disabled={busyId !== null}
                  className={dangerButtonClass}
                >
                  Từ chối
                </button>
              )}
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => onAction("confirm", row)}
                disabled={busyId !== null || recipientMissing}
                className={actionButtonClass}
              >
                Xác nhận đã hoàn
              </button>
              {!cancellationRefund && (
                <button
                  type="button"
                  onClick={() => onAction("reject", row)}
                  disabled={busyId !== null}
                  className={dangerButtonClass}
                >
                  Từ chối
                </button>
              )}
            </>
          )}
        </div>
      ) : null}
    </article>
  );
}
