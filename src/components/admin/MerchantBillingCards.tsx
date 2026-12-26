"use client";

import type { PlanFeatures } from "@/lib/plan-entitlement-display";
import { RefreshCw, ShieldCheck } from "lucide-react";
import { cn } from "@/lib/utils";

export type MerchantPlan = {
  id: number;
  name: string;
  slug?: string | null;
  price?: string | number | null;
  interval?: string | null;
  features?: PlanFeatures;
};

export type MerchantSubscriptionRecord = {
  id?: number;
  tenant_id?: string | null;
  user_id?: number | null;
  plan_id?: number | null;
  status?: string | null;
  starts_at?: string | null;
  ends_at?: string | null;
  trial_ends_at?: string | null;
  cancelled_at?: string | null;
  plan?: MerchantPlan | null;
};

export type PaymentInstructionsData = {
  environment?: string | null;
  amount?: string | number | null;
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

export type ReconciliationTransaction = {
  id?: number | string;
  type?: string | null;
  status?: string | null;
  amount?: string | number | null;
  gateway?: string | null;
  environment?: string | null;
  external_id?: string | null;
  created_at?: string | null;
};

export type ReconciliationCase = {
  id?: number | string;
  issue?: string | null;
  status?: string | null;
  provider?: string | null;
  expected_amount?: string | number | null;
  received_amount?: string | number | null;
  created_at?: string | null;
  resolved_at?: string | null;
};

export type PaymentReconciliationData = {
  status?: string | null;
  invoice?: {
    id?: number;
    invoice_number?: string | null;
    status?: string | null;
    amount?: string | number | null;
    discount_amount?: string | number | null;
    refunded_amount?: string | number | null;
    currency?: string | null;
    environment?: string | null;
    expires_at?: string | null;
    paid_at?: string | null;
  } | null;
  totals?: {
    payments?: string | number | null;
    refunds?: string | number | null;
    net?: string | number | null;
  } | null;
  transactions?: ReconciliationTransaction[] | null;
  reconciliation_cases?: ReconciliationCase[] | null;
};

export type MerchantInvoice = {
  id: number;
  invoice_number?: string | null;
  tenant_id?: string | null;
  plan_id?: number | null;
  subscription_id?: number | null;
  subtotal?: string | number | null;
  discount_amount?: string | number | null;
  amount?: string | number | null;
  refunded_amount?: string | number | null;
  currency?: string | null;
  coupon_code?: string | null;
  notes?: string | null;
  kind?: string | null;
  status?: string | null;
  payment_method?: string | null;
  paid_at?: string | null;
  expires_at?: string | null;
  created_at?: string | null;
  billing_start?: string | null;
  billing_end?: string | null;
  environment?: string | null;
  can_simulate?: boolean | null;
  can_download_pdf?: boolean | null;
  tenant?: { id?: string | null; name?: string | null } | null;
  plan?: { id?: number | null; name?: string | null } | null;
  payment_instructions?: PaymentInstructionsData | null;
  payment_instructions_available?: boolean | null;
  reconciliation?: PaymentReconciliationData | null;
};

const moneyFormatter = new Intl.NumberFormat("vi-VN", {
  style: "currency",
  currency: "VND",
  maximumFractionDigits: 0,
});

export function formatBillingMoney(value?: string | number | null): string {
  if (value === null || value === undefined || value === "") return "—";
  const amount = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(amount)) return "—";
  return moneyFormatter.format(amount);
}

export function formatBillingDateTime(value?: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Ho_Chi_Minh",
  });
}

export function formatBillingDate(value?: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "Asia/Ho_Chi_Minh",
  });
}

export const MERCHANT_SUBSCRIPTION_STATUS: Record<string, string> = {
  active: "Đang hoạt động",
  trialing: "Đang dùng thử",
  expired: "Đã hết hạn",
  cancelled: "Đã hủy",
  past_due: "Quá hạn thanh toán",
  suspended: "Tạm ngưng",
  none: "Chưa có gói",
};

export const MERCHANT_INVOICE_STATUS: Record<string, string> = {
  pending: "Chờ thanh toán",
  paid: "Đã thanh toán",
  failed: "Thất bại",
  expired: "Đã hết hạn",
  cancelled: "Đã hủy",
};

export const RECONCILIATION_STATUS: Record<string, string> = {
  awaiting_payment: "Đang chờ thanh toán",
  pending_with_transactions: "Có giao dịch chờ xử lý",
  needs_reconciliation: "Cần đối soát",
  matched: "Khớp",
  mismatch: "Lệch số tiền",
  not_payable: "Không thể thanh toán",
};

const statusTone = (status?: string | null): string => {
  switch ((status || "").toLowerCase()) {
    case "paid":
    case "active":
    case "matched":
      return "border-[var(--app-success-border)] bg-[var(--app-success-bg)] text-[var(--app-success)]";
    case "pending":
    case "trialing":
    case "awaiting_payment":
    case "pending_with_transactions":
      return "border-[var(--app-info-border)] bg-[var(--app-info-bg)] text-[var(--app-info)]";
    case "failed":
    case "mismatch":
    case "needs_reconciliation":
    case "expired":
    case "past_due":
    case "cancelled":
      return "border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] text-[var(--app-danger)]";
    default:
      return "border-[var(--app-border)] bg-[var(--app-muted)] text-[var(--app-muted-foreground)]";
  }
};

export function PaymentInstructionsCard({
  instructions,
}: {
  instructions: PaymentInstructionsData;
}) {
  const bank = instructions.bank ?? {};
  const environment = instructions.environment || "sandbox";
  return (
    <section
      aria-labelledby="merchant-payment-instructions-title"
      className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-muted)] p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3
            id="merchant-payment-instructions-title"
            className="text-base font-semibold text-[var(--app-card-foreground)]"
          >
            Hướng dẫn thanh toán
          </h3>
          <p className="mt-1 text-xs text-[var(--app-muted-foreground)]">
            Chuyển khoản đúng số tiền và nội dung; hóa đơn chỉ được ghi nhận khi nhận đủ tiền qua webhook sandbox đã xác thực.
          </p>
        </div>
        <span className="inline-flex items-center rounded-full border border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] px-2.5 py-0.5 text-xs font-semibold text-[var(--app-warning)]">
          {environment === "sandbox" ? "Mô phỏng (sandbox)" : environment}
        </span>
      </div>

      <div className="mt-4 grid gap-5 md:grid-cols-[180px_1fr]">
        {instructions.qr_url ? (
          <div className="flex flex-col items-center gap-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-card)] p-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={instructions.qr_url}
              alt="Mã VietQR sandbox cho hóa đơn"
              width={160}
              height={160}
              loading="lazy"
              className="h-40 w-40 object-contain"
            />
            <p className="text-center text-[11px] text-[var(--app-muted-foreground)]">VietQR sandbox</p>
          </div>
        ) : null}

        <dl className="grid gap-3 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-xs font-medium uppercase tracking-wide text-[var(--app-muted-foreground)]">Số tiền</dt>
            <dd className="mt-0.5 font-semibold tabular-nums text-[var(--app-card-foreground)]">
              {formatBillingMoney(instructions.amount)}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium uppercase tracking-wide text-[var(--app-muted-foreground)]">Mã tham chiếu</dt>
            <dd className="mt-0.5 break-all font-mono text-xs font-semibold text-[var(--app-card-foreground)]">
              {instructions.reference || "—"}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium uppercase tracking-wide text-[var(--app-muted-foreground)]">Nội dung chuyển khoản</dt>
            <dd className="mt-0.5 break-all font-mono text-xs font-semibold text-[var(--app-card-foreground)]">
              {instructions.transfer_content || instructions.reference || "—"}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium uppercase tracking-wide text-[var(--app-muted-foreground)]">Hạn thanh toán</dt>
            <dd className="mt-0.5 text-[var(--app-card-foreground)]">{formatBillingDateTime(instructions.expires_at)}</dd>
          </div>
          <div>
            <dt className="text-xs font-medium uppercase tracking-wide text-[var(--app-muted-foreground)]">Ngân hàng</dt>
            <dd className="mt-0.5 text-[var(--app-card-foreground)]">
              {bank.bank_name || bank.bank_bin || "—"}
              {bank.bank_bin && bank.bank_name ? ` (${bank.bank_bin})` : ""}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium uppercase tracking-wide text-[var(--app-muted-foreground)]">Số tài khoản</dt>
            <dd className="mt-0.5 break-all font-mono text-xs font-semibold text-[var(--app-card-foreground)]">
              {bank.account_number || "—"}
            </dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="text-xs font-medium uppercase tracking-wide text-[var(--app-muted-foreground)]">Chủ tài khoản</dt>
            <dd className="mt-0.5 text-[var(--app-card-foreground)]">{bank.account_holder || "—"}</dd>
          </div>
        </dl>
      </div>

      {instructions.note ? (
        <p className="mt-4 flex items-start gap-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-card)] px-3 py-2 text-xs text-[var(--app-muted-foreground)]">
          <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--app-primary)]" aria-hidden="true" />
          {instructions.note}
        </p>
      ) : null}
    </section>
  );
}

export function MerchantReconciliationCard({
  reconciliation,
  onRefresh,
  refreshing = false,
}: {
  reconciliation: PaymentReconciliationData;
  onRefresh?: () => void;
  refreshing?: boolean;
}) {
  const status = reconciliation.status || "awaiting_payment";
  const totals = reconciliation.totals ?? {};
  const transactions = reconciliation.transactions ?? [];
  const cases = reconciliation.reconciliation_cases ?? [];

  return (
    <section
      aria-labelledby="merchant-reconciliation-title"
      className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-card)] p-5 text-[var(--app-card-foreground)]"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 id="merchant-reconciliation-title" className="text-base font-semibold text-[var(--app-card-foreground)]">
            Đối soát thanh toán
          </h3>
          <p className="mt-1 text-xs text-[var(--app-muted-foreground)]">
            Trạng thái đối soát và giao dịch sandbox gắn với hóa đơn này.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span
            className={cn(
              "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium",
              statusTone(status),
            )}
          >
            {RECONCILIATION_STATUS[status] ?? status}
          </span>
          {onRefresh ? (
            <button
              type="button"
              onClick={onRefresh}
              disabled={refreshing}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-card)] px-3 text-xs font-medium text-[var(--app-card-foreground)] hover:bg-[var(--app-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] disabled:opacity-60"
            >
              <RefreshCw
                className={cn("h-3.5 w-3.5", refreshing && "animate-spin")}
                aria-hidden="true"
              />
              Làm mới đối soát
            </button>
          ) : null}
        </div>
      </div>

      <dl className="mt-4 grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-[var(--app-border)] bg-[var(--app-muted)] px-3 py-2">
          <dt className="text-xs text-[var(--app-muted-foreground)]">Tổng thanh toán</dt>
          <dd className="mt-0.5 font-semibold tabular-nums text-[var(--app-card-foreground)]">
            {formatBillingMoney(totals.payments)}
          </dd>
        </div>
        <div className="rounded-xl border border-[var(--app-border)] bg-[var(--app-muted)] px-3 py-2">
          <dt className="text-xs text-[var(--app-muted-foreground)]">Tổng hoàn phí</dt>
          <dd className="mt-0.5 font-semibold tabular-nums text-[var(--app-card-foreground)]">
            {formatBillingMoney(totals.refunds)}
          </dd>
        </div>
        <div className="rounded-xl border border-[var(--app-border)] bg-[var(--app-muted)] px-3 py-2">
          <dt className="text-xs text-[var(--app-muted-foreground)]">Thực thu ròng</dt>
          <dd className="mt-0.5 font-semibold tabular-nums text-[var(--app-card-foreground)]">
            {formatBillingMoney(totals.net)}
          </dd>
        </div>
      </dl>

      {cases.length > 0 ? (
        <div className="mt-4">
          <h4 className="text-xs font-semibold uppercase tracking-wide text-[var(--app-muted-foreground)]">
            Vấn đề đối soát
          </h4>
          <ul className="mt-2 space-y-2">
            {cases.map((item, index) => (
              <li
                key={item.id ?? index}
                className="rounded-xl border border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] px-3 py-2 text-xs text-[var(--app-warning)]"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold">{item.issue || "Vấn đề"}</span>
                  <span>{item.status || "—"}</span>
                  <span className="text-[var(--app-warning)]">
                    Mong đợi: {formatBillingMoney(item.expected_amount)} · Nhận:{" "}
                    {formatBillingMoney(item.received_amount)}
                  </span>
                </div>
                <p className="mt-0.5 text-[var(--app-warning)]">
                  {item.provider || "—"} · {formatBillingDateTime(item.created_at)}
                </p>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {transactions.length > 0 ? (
        <div className="mt-4">
          <h4 className="text-xs font-semibold uppercase tracking-wide text-[var(--app-muted-foreground)]">
            Giao dịch sandbox
          </h4>
          <ul className="mt-2 space-y-2">
            {transactions.map((transaction, index) => (
              <li
                key={transaction.id ?? index}
                className="rounded-xl border border-[var(--app-border)] bg-[var(--app-muted)] px-3 py-2 text-xs text-[var(--app-card-foreground)]"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-[11px]">{transaction.type || "payment"}</span>
                  <span
                    className={cn(
                      "inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium",
                      statusTone(transaction.status),
                    )}
                  >
                    {transaction.status || "pending"}
                  </span>
                  <span className="font-semibold tabular-nums">
                    {formatBillingMoney(transaction.amount)}
                  </span>
                  <span className="text-[var(--app-muted-foreground)]">
                    {transaction.gateway || "—"} · {transaction.environment || "sandbox"}
                  </span>
                </div>
                <p className="mt-0.5 text-[var(--app-muted-foreground)]">
                  {transaction.external_id || `#${transaction.id ?? "—"}`} ·{" "}
                  {formatBillingDateTime(transaction.created_at)}
                </p>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {transactions.length === 0 && cases.length === 0 ? (
        <p className="mt-4 rounded-xl border border-dashed border-[var(--app-border)] px-3 py-4 text-center text-xs text-[var(--app-muted-foreground)]">
          Chưa có giao dịch hay vấn đề đối soát nào cho hóa đơn này.
        </p>
      ) : null}
    </section>
  );
}
