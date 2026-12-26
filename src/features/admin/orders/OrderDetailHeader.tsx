"use client";

import { ArrowLeft, X } from "lucide-react";
import RefundRecordLinks from "@/components/admin/RefundRecordLinks";
import { formatDateTime, formatMoney } from "@/lib/format";
import {
  FulfillmentStatusBadge,
  OrderStatusBadge,
  PaymentMethodChip,
  PaymentStatusBadge,
} from "@/components/admin/OrderStatusBadges";

export type OrderStatusUpdateInput = {
  status?: string;
  fulfillment_status?: string;
};

const primaryButtonClass =
  "inline-flex min-h-10 items-center justify-center rounded-lg bg-[var(--app-primary)] px-3.5 py-2 text-xs font-semibold text-[var(--app-primary-foreground)] shadow-sm transition-colors hover:bg-[var(--app-primary-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] disabled:cursor-not-allowed disabled:opacity-50";

const secondaryButtonClass =
  "inline-flex min-h-10 items-center justify-center rounded-lg border border-[var(--app-border)] bg-[var(--app-card)] px-3.5 py-2 text-xs font-semibold text-[var(--app-card-foreground)] transition-colors hover:bg-[var(--app-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] disabled:cursor-not-allowed disabled:opacity-50";

const dangerButtonClass =
  "inline-flex min-h-10 items-center justify-center rounded-lg border border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] px-3.5 py-2 text-xs font-semibold text-[var(--app-danger)] transition-colors hover:border-[var(--app-danger)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] disabled:cursor-not-allowed disabled:opacity-50";

export default function OrderDetailHeader({
  order,
  allowedActions,
  isUpdating,
  variant = "page",
  onBack,
  onClose,
  onUpdateStatus,
  onCodCollect,
  onCodRemit,
  onRefused,
}: {
  order: Record<string, unknown>;
  allowedActions: string[];
  isUpdating: boolean;
  variant?: "page" | "dialog";
  onBack?: () => void;
  onClose?: () => void;
  onUpdateStatus: (updates: OrderStatusUpdateInput) => void;
  onCodCollect?: () => void;
  onCodRemit?: () => void;
  onRefused?: () => void;
}) {
  const status = String(order.status ?? "");
  const financial = String(order.financial_status ?? "");
  const fulfillment = String(order.fulfillment_status ?? "");
  const paymentMethod = String(order.payment_method ?? "");
  const cancelled = status === "cancelled";
  const can = (action: string) => allowedActions.includes(action);

  const confirmVisible = status === "open" && can("confirm");
  const completeVisible = status === "confirmed" && can("complete");
  const cancelVisible =
    !cancelled && status !== "completed" && can("cancel");
  const cancellation = order.merchant_cancellation as { allowed?: boolean; refund_dong?: number; reason?: string | null; code?: string | null } | undefined;
  const cancellationRefund = cancelVisible && Number(cancellation?.refund_dong ?? 0) > 0 ? Number(cancellation?.refund_dong) : 0;
  const cancellationBlockedReason = !cancelVisible && !cancelled && status !== "completed" && fulfillment === "unfulfilled" && cancellation?.allowed === false ? cancellation.reason : null;
  const dispatchVisible =
    !cancelled && fulfillment === "unfulfilled" && can("dispatch");
  const deliveredVisible =
    !cancelled && fulfillment === "fulfilled" && can("mark_delivered");
  const collectVisible =
    !cancelled &&
    paymentMethod === "cod" &&
    can("record_cod_collection") &&
    Boolean(onCodCollect);
  const remitVisible =
    !cancelled &&
    paymentMethod === "cod" &&
    can("record_cod_remittance") &&
    Boolean(onCodRemit);
  const refusedVisible =
    Boolean(onRefused) &&
    cancelVisible &&
    cancellationRefund === 0 &&
    status === "confirmed" &&
    ["unfulfilled", "shipped"].includes(fulfillment);

  const hasVisibleAction =
    confirmVisible ||
    completeVisible ||
    cancelVisible ||
    dispatchVisible ||
    deliveredVisible ||
    collectVisible ||
    remitVisible ||
    refusedVisible;

  const orderNumber = String(order.order_number ?? "");

  return (
    <header className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-card)] p-4 text-[var(--app-card-foreground)] shadow-sm sm:p-5">
      <div className="flex items-start gap-3">
        {variant === "page" && onBack ? (
          <button
            type="button"
            onClick={onBack}
            aria-label="Quay lại danh sách đơn hàng"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--app-border)] bg-[var(--app-card)] text-[var(--app-muted-foreground)] transition-colors hover:bg-[var(--app-muted)] hover:text-[var(--app-card-foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]"
          >
            <ArrowLeft className="h-5 w-5" aria-hidden="true" />
          </button>
        ) : null}

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--app-muted-foreground)]">
                Chi tiết đơn hàng
              </p>
              <h1 className="mt-0.5 break-words text-xl font-semibold tracking-tight text-[var(--app-card-foreground)] sm:text-2xl">
                Đơn hàng {orderNumber}
              </h1>
              <p className="mt-1 text-xs text-[var(--app-muted-foreground)]">
                Đặt lúc {formatDateTime(order.created_at as string | undefined)}
              </p>
            </div>
            {variant === "dialog" && onClose ? (
              <button
                type="button"
                onClick={onClose}
                aria-label="Đóng"
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-transparent text-[var(--app-muted-foreground)] transition-colors hover:border-[var(--app-border)] hover:bg-[var(--app-muted)] hover:text-[var(--app-popover-foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            ) : null}
          </div>

          <dl className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
            <div className="flex items-center gap-1.5">
              <dt className="font-semibold text-[var(--app-muted-foreground)]">
                Đơn hàng
              </dt>
              <dd>
                <OrderStatusBadge status={status} />
              </dd>
            </div>
            <div className="flex items-center gap-1.5">
              <dt className="font-semibold text-[var(--app-muted-foreground)]">
                Thanh toán
              </dt>
              <dd className="flex flex-wrap items-center gap-1.5">
                <PaymentStatusBadge status={financial} />
                <PaymentMethodChip method={paymentMethod} />
              </dd>
            </div>
            <div className="flex items-center gap-1.5">
              <dt className="font-semibold text-[var(--app-muted-foreground)]">
                Giao hàng
              </dt>
              <dd>
                <FulfillmentStatusBadge status={fulfillment} />
              </dd>
            </div>
          </dl>
          <div className="mt-2 empty:hidden">
            <RefundRecordLinks refunds={order.refunds ?? order.refund_links} />
          </div>
        </div>
      </div>

      {isUpdating || hasVisibleAction ? (
        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[var(--app-border)] pt-4">
          {isUpdating ? (
            <span
              role="status"
              className="inline-flex items-center rounded-full border border-[var(--app-border)] bg-[var(--app-muted)] px-2.5 py-1 text-[11px] font-semibold text-[var(--app-muted-foreground)]"
            >
              Đang lưu...
            </span>
          ) : null}
          {confirmVisible ? (
            <button
              type="button"
              disabled={isUpdating}
              onClick={() => onUpdateStatus({ status: "confirmed" })}
              className={primaryButtonClass}
            >
              Xác nhận đơn
            </button>
          ) : null}
          {completeVisible ? (
            <button
              type="button"
              disabled={isUpdating}
              onClick={() => onUpdateStatus({ status: "completed" })}
              className={primaryButtonClass}
            >
              Hoàn thành đơn
            </button>
          ) : null}
          {dispatchVisible ? (
            <button
              type="button"
              disabled={isUpdating}
              onClick={() => onUpdateStatus({ fulfillment_status: "fulfilled" })}
              className={primaryButtonClass}
            >
              Bắt đầu giao hàng
            </button>
          ) : null}
          {deliveredVisible ? (
            <button
              type="button"
              disabled={isUpdating}
              onClick={() =>
                onUpdateStatus({ fulfillment_status: "delivered" })
              }
              className={primaryButtonClass}
            >
              Xác nhận đã giao
            </button>
          ) : null}
          {collectVisible ? (
            <button
              type="button"
              disabled={isUpdating}
              onClick={onCodCollect}
              className={secondaryButtonClass}
            >
              Đã thu tiền từ khách
            </button>
          ) : null}
          {remitVisible ? (
            <button
              type="button"
              disabled={isUpdating}
              onClick={onCodRemit}
              className={primaryButtonClass}
            >
              Shop đã nhận tiền
            </button>
          ) : null}
          {refusedVisible ? (
            <button
              type="button"
              disabled={isUpdating}
              onClick={onRefused}
              className={secondaryButtonClass}
            >
              Khách từ chối nhận hàng
            </button>
          ) : null}
          {cancelVisible ? (
            <button
              type="button"
              disabled={isUpdating}
              onClick={() => {
                if (
                  typeof window === "undefined" ||
                  window.confirm(
                    cancellationRefund > 0
                      ? `Hủy đơn, giải phóng tồn kho và lập nghĩa vụ hoàn tiền ${formatMoney(cancellationRefund)}? Phiếu chờ chủ cửa hàng duyệt và xác nhận chứng từ. Hệ thống không tự chuyển tiền.`
                      : "Hủy đơn hàng này và tự động hoàn trả tồn kho?",
                  )
                ) {
                  onUpdateStatus({ status: "cancelled" });
                }
              }}
              className={dangerButtonClass}
            >
              {cancellationRefund > 0 ? "Hủy đơn & lập hoàn tiền" : "Hủy đơn (hoàn tồn kho)"}
            </button>
          ) : null}
        </div>
      ) : null}
      {cancellationRefund > 0 && (
        <p className="mt-3 rounded-lg border border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] px-3 py-2 text-xs text-[var(--app-warning)]">
          Hủy đơn sẽ giải phóng tồn kho và lập nghĩa vụ hoàn tiền <strong>{formatMoney(cancellationRefund)}</strong> chờ chủ cửa hàng xử lý. Không tự chuyển tiền.
        </p>
      )}
      {cancellationBlockedReason && (
        <p className="mt-3 text-xs font-medium text-[var(--app-warning)]">Chưa thể hủy đơn: {cancellationBlockedReason}</p>
      )}
    </header>
  );
}
