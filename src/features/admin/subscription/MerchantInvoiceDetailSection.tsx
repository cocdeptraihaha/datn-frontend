"use client";

import { RefreshCw } from "lucide-react";
import {
  MERCHANT_INVOICE_STATUS,
  MerchantReconciliationCard,
  PaymentInstructionsCard,
  formatBillingDate,
  formatBillingDateTime,
  formatBillingMoney,
  type MerchantInvoice,
  type PaymentInstructionsData,
  type PaymentReconciliationData,
} from "@/components/admin/MerchantBillingCards";
import { cn } from "@/lib/utils";
import { buttonSecondary, statusBadgeClass } from "./subscription-utils";

export default function MerchantInvoiceDetailSection({
  tenantId,
  tenantName,
  detailPending,
  detailError,
  detailErrorMessage,
  detailFetching,
  detail,
  paymentInstructions,
  reconciliation,
  onRefetchDetail,
  onCloseDetail,
}: {
  tenantId: string;
  tenantName: string | null;
  detailPending: boolean;
  detailError: boolean;
  detailErrorMessage: string | null;
  detailFetching: boolean;
  detail: MerchantInvoice | null;
  paymentInstructions: PaymentInstructionsData | null;
  reconciliation: PaymentReconciliationData | null;
  onRefetchDetail: () => void;
  onCloseDetail: () => void;
}) {
  return (
    <section
      aria-labelledby="merchant-invoice-detail-heading"
      className="admin-card space-y-4 p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2
            id="merchant-invoice-detail-heading"
            className="text-base font-semibold text-[var(--app-card-foreground)]"
          >
            Chi tiết hóa đơn &amp; đối soát
          </h2>
          <p className="mt-1 text-sm text-[var(--app-muted-foreground)]">
            Hóa đơn của cửa hàng {tenantName?.trim() || tenantId}. Làm mới để
            cập nhật trạng thái thanh toán sandbox.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onRefetchDetail}
            disabled={detailFetching}
            className={buttonSecondary}
          >
            <RefreshCw
              className={cn("h-3.5 w-3.5", detailFetching && "animate-spin")}
              aria-hidden="true"
            />
            Làm mới hóa đơn
          </button>
          <button
            type="button"
            onClick={onCloseDetail}
            className={buttonSecondary}
          >
            Đóng
          </button>
        </div>
      </div>

      {detailPending ? (
        <p role="status" className="text-sm text-[var(--app-muted-foreground)]">
          Đang tải chi tiết hóa đơn…
        </p>
      ) : detailError ? (
        <p role="alert" className="text-sm text-[var(--app-danger)]">
          {detailErrorMessage}
        </p>
      ) : !detail ? (
        <p className="text-sm text-[var(--app-muted-foreground)]">
          Không tìm thấy hóa đơn.
        </p>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="break-all font-mono text-sm font-semibold text-[var(--app-card-foreground)]">
              {detail.invoice_number || `#${detail.id}`}
            </h3>
            <span
              className={cn(
                "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset",
                statusBadgeClass(detail.status),
              )}
            >
              {MERCHANT_INVOICE_STATUS[detail.status || ""] ??
                detail.status ??
                "—"}
            </span>
            <span className="inline-flex items-center rounded-full border border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--app-warning)]">
              {(detail.environment || "sandbox") === "sandbox"
                ? "Mô phỏng (sandbox)"
                : detail.environment}
            </span>
          </div>

          <dl className="grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-[var(--app-muted-foreground)]">
                Gói
              </dt>
              <dd className="mt-0.5 font-medium text-[var(--app-card-foreground)]">
                {detail.plan?.name?.trim() || "—"}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-[var(--app-muted-foreground)]">
                Số tiền
              </dt>
              <dd className="mt-0.5 font-semibold tabular-nums text-[var(--app-card-foreground)]">
                {formatBillingMoney(detail.amount)}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-[var(--app-muted-foreground)]">
                Hạn thanh toán
              </dt>
              <dd className="mt-0.5 text-[var(--app-card-foreground)]">
                {formatBillingDateTime(detail.expires_at)}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-[var(--app-muted-foreground)]">
                Đã thanh toán lúc
              </dt>
              <dd className="mt-0.5 text-[var(--app-card-foreground)]">
                {formatBillingDateTime(detail.paid_at)}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-[var(--app-muted-foreground)]">
                Kỳ thanh toán
              </dt>
              <dd className="mt-0.5 text-[var(--app-card-foreground)]">
                {formatBillingDate(detail.billing_start)} –{" "}
                {formatBillingDate(detail.billing_end)}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-[var(--app-muted-foreground)]">
                Giảm giá
              </dt>
              <dd className="mt-0.5 text-[var(--app-card-foreground)]">
                {formatBillingMoney(detail.discount_amount)}
                {detail.coupon_code ? ` (${detail.coupon_code})` : ""}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-[var(--app-muted-foreground)]">
                Đã hoàn
              </dt>
              <dd className="mt-0.5 text-[var(--app-card-foreground)]">
                {formatBillingMoney(detail.refunded_amount)}
              </dd>
            </div>
          </dl>

          {detail.status === "pending" ? (
            detail.payment_instructions_available === true &&
            paymentInstructions ? (
              <PaymentInstructionsCard instructions={paymentInstructions} />
            ) : detail.payment_instructions_available === false ? (
              <p
                role="status"
                className="rounded-xl border border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] px-4 py-3 text-sm text-[var(--app-warning)]"
              >
                Backend chưa cấu hình tài khoản ngân hàng sandbox cho VietQR
                nên chưa có hướng dẫn thanh toán. Hệ thống không hiển thị mã
                giả.
              </p>
            ) : (
              <p
                role="status"
                className="text-sm text-[var(--app-muted-foreground)]"
              >
                Chưa có hướng dẫn thanh toán cho hóa đơn này. Bấm “Làm mới hóa
                đơn” để kiểm tra lại.
              </p>
            )
          ) : null}

          {reconciliation ? (
            <MerchantReconciliationCard
              reconciliation={reconciliation}
              onRefresh={onRefetchDetail}
              refreshing={detailFetching}
            />
          ) : (
            <p className="rounded-xl border border-dashed border-[var(--app-border)] px-4 py-3 text-sm text-[var(--app-muted-foreground)]">
              Chưa có dữ liệu đối soát cho hóa đơn này.
            </p>
          )}
        </>
      )}
    </section>
  );
}
