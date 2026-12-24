"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Copy,
  Download,
  FileText,
  FlaskConical,
  Loader2,
  Printer,
  QrCode,
  RefreshCw,
  ShieldCheck,
  Store,
} from "lucide-react";
import { useAdminAccess } from "@/components/admin/AdminAccessProvider";
import {
  MERCHANT_INVOICE_STATUS,
  formatBillingDate,
  formatBillingDateTime,
  formatBillingMoney,
  type MerchantInvoice,
  type PaymentInstructionsData,
} from "@/components/admin/MerchantBillingCards";
import { useAccessToken } from "@/lib/useAccessToken";
import { cn } from "@/lib/utils";
import {
  buttonPrimary,
  buttonSecondary,
  readApiError,
  statusBadgeClass,
} from "./subscription-utils";
import useSubscriptionInvoicePayment from "./useSubscriptionInvoicePayment";

const COPY_FEEDBACK_MS = 2_500;
const MAX_EXPIRY_TIMEOUT_MS = 2_147_483_647;
const CREATE_STORE_RESUME_STORAGE_KEY = "create_store_plan_resume";

type CopyState = "idle" | "copied" | "error";

const isPaymentExpired = (value?: string | null) => {
  if (!value) return false;
  const expiresAt = Date.parse(value);
  return Number.isFinite(expiresAt) && Date.now() >= expiresAt;
};

const clearCreateStoreResumeForTenant = (tenantId?: string | null) => {
  if (!tenantId || typeof window === "undefined") return;
  try {
    const raw = window.sessionStorage.getItem(CREATE_STORE_RESUME_STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as { store?: { tenantId?: unknown } } | null;
    if (parsed?.store?.tenantId !== tenantId) return;
    window.sessionStorage.removeItem(CREATE_STORE_RESUME_STORAGE_KEY);
  } catch {
  }
};

function InvoiceCopyButton({ value }: { value: string }) {
  const [copyState, setCopyState] = useState<CopyState>("idle");

  useEffect(() => {
    if (copyState === "idle") return;
    const timer = window.setTimeout(
      () => setCopyState("idle"),
      COPY_FEEDBACK_MS,
    );
    return () => window.clearTimeout(timer);
  }, [copyState]);

  const handleCopy = async () => {
    try {
      if (!navigator.clipboard) throw new Error("CLIPBOARD_UNAVAILABLE");
      await navigator.clipboard.writeText(value);
      setCopyState("copied");
    } catch (error: unknown) {
      console.error(
        "[admin/subscription] copy transfer content error",
        error instanceof Error ? error.message : "unknown error",
      );
      setCopyState("error");
    }
  };

  return (
    <div className="min-w-0">
      <div className="flex flex-wrap items-center gap-2">
        <code className="select-all break-all rounded-lg border border-[var(--app-border)] bg-[var(--app-muted)] px-2.5 py-1.5 font-mono text-xs font-semibold text-[var(--app-card-foreground)]">
          {value}
        </code>
        <button
          type="button"
          onClick={() => void handleCopy()}
          aria-label="Sao chép nội dung chuyển khoản"
          className={buttonSecondary}
        >
          {copyState === "copied" ? (
            <Check className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          {copyState === "copied" ? "Đã sao chép" : "Sao chép"}
        </button>
      </div>
      <p
        role="status"
        aria-live="polite"
        className="mt-1.5 min-h-4 text-xs text-[var(--app-muted-foreground)]"
      >
        {copyState === "copied"
          ? "Đã sao chép nội dung chuyển khoản."
          : null}
        {copyState === "error"
          ? "Không thể sao chép tự động. Vui lòng chọn và sao chép nội dung phía trên."
          : null}
      </p>
    </div>
  );
}

function PaymentInstructionsBlock({
  detail,
  instructions,
}: {
  detail: MerchantInvoice;
  instructions: PaymentInstructionsData;
}) {
  const [qrFailedUrl, setQrFailedUrl] = useState<string | null>(null);
  const bank = instructions.bank ?? {};
  const bankLabel =
    bank.bank_name && bank.bank_bin
      ? `${bank.bank_name} (${bank.bank_bin})`
      : bank.bank_name || bank.bank_bin || "—";
  const transferContent =
    instructions.transfer_content || instructions.reference || "";
  const qrUrl = instructions.qr_url || null;
  const qrFailed = Boolean(qrUrl) && qrFailedUrl === qrUrl;

  return (
    <div className="space-y-4">
      <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-[var(--app-border)] bg-[var(--app-card)] p-4 text-center">
        {qrUrl && !qrFailed ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={qrUrl}
              alt="Mã VietQR sandbox cho hóa đơn"
              width={192}
              height={192}
              loading="lazy"
              onError={() => setQrFailedUrl(qrUrl)}
              className="mx-auto h-48 w-48 max-w-full object-contain"
            />
            <p className="text-xs text-[var(--app-muted-foreground)]">
              VietQR sandbox
            </p>
          </>
        ) : qrFailed ? (
          <div
            role="alert"
            className="flex min-h-40 w-full max-w-md flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-[var(--app-border)] bg-[var(--app-muted)] p-4"
          >
            <QrCode
              className="h-6 w-6 text-[var(--app-muted-foreground)]"
              aria-hidden="true"
            />
            <p className="text-sm font-medium text-[var(--app-card-foreground)]">
              Không tải được mã VietQR.
            </p>
            <p className="text-xs leading-5 text-[var(--app-muted-foreground)]">
              Bạn vẫn có thể dùng nút Giả lập thanh toán hoặc xem thông tin mô
              phỏng bên dưới.
            </p>
          </div>
        ) : (
          <div
            role="status"
            className="flex min-h-40 w-full max-w-md flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-[var(--app-border)] bg-[var(--app-muted)] p-4"
          >
            <QrCode
              className="h-6 w-6 text-[var(--app-muted-foreground)]"
              aria-hidden="true"
            />
            <p className="text-xs leading-5 text-[var(--app-muted-foreground)]">
              Chưa có mã QR mô phỏng. Bạn vẫn có thể dùng nút Giả lập thanh toán
              hoặc xem thông tin bên dưới.
            </p>
          </div>
        )}
      </div>

      <dl className="grid grid-cols-1 gap-2.5 text-sm">
        <div className="rounded-xl border border-[var(--app-border)] bg-[var(--app-card)] px-4 py-3 sm:grid sm:grid-cols-[180px_minmax(0,1fr)] sm:items-baseline sm:gap-4">
          <dt className="text-xs font-medium uppercase tracking-wide text-[var(--app-muted-foreground)]">
            Số tiền
          </dt>
          <dd className="mt-1 font-semibold tabular-nums text-[var(--app-card-foreground)] sm:mt-0">
            {formatBillingMoney(instructions.amount ?? detail.amount)}
          </dd>
        </div>
        <div className="rounded-xl border border-[var(--app-border)] bg-[var(--app-card)] px-4 py-3 sm:grid sm:grid-cols-[180px_minmax(0,1fr)] sm:items-baseline sm:gap-4">
          <dt className="text-xs font-medium uppercase tracking-wide text-[var(--app-muted-foreground)]">
            Ngân hàng
          </dt>
          <dd className="mt-1 break-words text-[var(--app-card-foreground)] sm:mt-0">
            {bankLabel}
          </dd>
        </div>
        <div className="rounded-xl border border-[var(--app-border)] bg-[var(--app-card)] px-4 py-3 sm:grid sm:grid-cols-[180px_minmax(0,1fr)] sm:items-baseline sm:gap-4">
          <dt className="text-xs font-medium uppercase tracking-wide text-[var(--app-muted-foreground)]">
            Số tài khoản
          </dt>
          <dd className="mt-1 break-all font-mono text-xs font-semibold text-[var(--app-card-foreground)] sm:mt-0">
            {bank.account_number || "—"}
          </dd>
        </div>
        <div className="rounded-xl border border-[var(--app-border)] bg-[var(--app-card)] px-4 py-3 sm:grid sm:grid-cols-[180px_minmax(0,1fr)] sm:items-baseline sm:gap-4">
          <dt className="text-xs font-medium uppercase tracking-wide text-[var(--app-muted-foreground)]">
            Chủ tài khoản
          </dt>
          <dd className="mt-1 break-words text-[var(--app-card-foreground)] sm:mt-0">
            {bank.account_holder || "—"}
          </dd>
        </div>
        <div className="rounded-xl border border-[var(--app-border)] bg-[var(--app-card)] px-4 py-3 sm:grid sm:grid-cols-[180px_minmax(0,1fr)] sm:items-baseline sm:gap-4">
          <dt className="text-xs font-medium uppercase tracking-wide text-[var(--app-muted-foreground)]">
            Nội dung chuyển khoản
          </dt>
          <dd className="mt-1.5 sm:mt-0">
            {transferContent ? (
              <InvoiceCopyButton value={transferContent} />
            ) : (
              <span className="text-[var(--app-muted-foreground)]">—</span>
            )}
          </dd>
        </div>
        <div className="rounded-xl border border-[var(--app-border)] bg-[var(--app-card)] px-4 py-3 sm:grid sm:grid-cols-[180px_minmax(0,1fr)] sm:items-baseline sm:gap-4">
          <dt className="text-xs font-medium uppercase tracking-wide text-[var(--app-muted-foreground)]">
            Hạn thanh toán
          </dt>
          <dd className="mt-1 text-[var(--app-card-foreground)] sm:mt-0">
            {formatBillingDateTime(
              instructions.expires_at ?? detail.expires_at,
            )}
          </dd>
        </div>
      </dl>
    </div>
  );
}

function InvoicePrintSheet({
  detail,
  shopName,
}: {
  detail: MerchantInvoice;
  shopName: string;
}) {
  return (
    <div className="merchant-invoice-print-sheet" aria-hidden="true">
      <style>{`
.merchant-invoice-print-sheet { display: none; }
@media print {
  @page { size: A4; margin: 14mm; }
  :root, html, body {
    color-scheme: light !important;
    background: Canvas !important;
  }
  html, body {
    margin: 0 !important;
    padding: 0 !important;
    width: auto !important;
    height: auto !important;
    min-height: 0 !important;
    overflow: visible !important;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }
  body * { visibility: hidden !important; }
  body *:not(.merchant-invoice-print-sheet):not(.merchant-invoice-print-sheet *):not(:has(.merchant-invoice-print-sheet)) {
    display: none !important;
  }
  body :has(.merchant-invoice-print-sheet):not(.merchant-invoice-print-sheet) {
    display: block !important;
    position: static !important;
    float: none !important;
    transform: none !important;
    filter: none !important;
    contain: none !important;
    margin: 0 !important;
    padding: 0 !important;
    border: 0 !important;
    background: transparent !important;
    box-shadow: none !important;
    width: auto !important;
    max-width: none !important;
    height: auto !important;
    min-height: 0 !important;
    overflow: visible !important;
  }
  .merchant-invoice-print-sheet,
  .merchant-invoice-print-sheet * {
    visibility: visible !important;
  }
  .merchant-invoice-print-sheet {
    display: block !important;
    position: static !important;
    margin: 0 !important;
    padding: 0 !important;
    width: 100% !important;
    max-width: 100% !important;
    background: var(--merchant-invoice-print-paper) !important;
    color: var(--merchant-invoice-print-ink) !important;
    font-family: "Segoe UI", ui-sans-serif, system-ui, -apple-system, Arial, sans-serif;
    font-size: 10.5pt;
    line-height: 1.45;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
    orphans: 3;
    widows: 3;
  }
  .merchant-invoice-print-sheet h1,
  .merchant-invoice-print-sheet p,
  .merchant-invoice-print-sheet dl,
  .merchant-invoice-print-sheet dd,
  .merchant-invoice-print-sheet dt {
    margin: 0;
  }
  .merchant-invoice-print-page {
    display: block;
    width: 100%;
  }
  .merchant-invoice-print-header {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 16pt;
    padding-bottom: 12pt;
    border-bottom: 2pt solid var(--merchant-invoice-print-ink);
    break-inside: avoid;
    page-break-inside: avoid;
  }
  .merchant-invoice-print-header-main {
    min-width: 0;
  }
  .merchant-invoice-print-brand {
    color: var(--merchant-invoice-print-accent) !important;
    font-size: 8.5pt;
    font-weight: 700;
    letter-spacing: 0.22em;
    text-transform: uppercase;
  }
  .merchant-invoice-print-title {
    margin-top: 4pt !important;
    color: var(--merchant-invoice-print-ink);
    font-size: 22pt;
    font-weight: 700;
    line-height: 1.1;
    letter-spacing: -0.01em;
  }
  .merchant-invoice-print-header-meta {
    flex: 0 1 45%;
    min-width: 0;
    text-align: right;
  }
  .merchant-invoice-print-label {
    color: var(--merchant-invoice-print-muted);
    font-size: 8pt;
    font-weight: 600;
    letter-spacing: 0.08em;
    text-transform: uppercase;
  }
  .merchant-invoice-print-invoice-number {
    margin-top: 2pt !important;
    color: var(--merchant-invoice-print-ink);
    font-family: ui-monospace, SFMono-Regular, "Cascadia Mono", Consolas, monospace;
    font-size: 11pt;
    font-weight: 700;
    overflow-wrap: anywhere;
    word-break: break-word;
  }
  .merchant-invoice-print-sandbox {
    display: inline-block;
    margin-top: 6pt !important;
    padding: 2pt 7pt;
    border: 0.75pt solid var(--merchant-invoice-print-accent);
    border-radius: 999px;
    color: var(--merchant-invoice-print-accent);
    font-size: 8pt;
    font-weight: 600;
  }
  .merchant-invoice-print-metadata {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10pt 20pt;
    margin-top: 16pt !important;
    padding: 12pt 14pt;
    border: 0.75pt solid var(--merchant-invoice-print-rule);
    border-left: 3pt solid var(--merchant-invoice-print-accent);
    border-radius: 4pt;
    background: var(--merchant-invoice-print-surface) !important;
    break-inside: avoid;
    page-break-inside: avoid;
  }
  .merchant-invoice-print-metadata-item {
    min-width: 0;
    break-inside: avoid;
    page-break-inside: avoid;
  }
  .merchant-invoice-print-metadata dt {
    color: var(--merchant-invoice-print-muted);
    font-size: 8pt;
    font-weight: 600;
    letter-spacing: 0.06em;
    text-transform: uppercase;
  }
  .merchant-invoice-print-metadata dd {
    margin-top: 2pt;
    color: var(--merchant-invoice-print-ink);
    font-size: 10.5pt;
    font-weight: 600;
    overflow-wrap: anywhere;
    word-break: break-word;
  }
  .merchant-invoice-print-charges {
    width: 100%;
    margin-top: 16pt !important;
    border-collapse: collapse;
    font-size: 10.5pt;
    break-inside: avoid;
    page-break-inside: avoid;
  }
  .merchant-invoice-print-charges tr {
    break-inside: avoid;
    page-break-inside: avoid;
  }
  .merchant-invoice-print-charges td {
    padding: 8pt 0;
    border-bottom: 0.75pt solid var(--merchant-invoice-print-rule-soft);
    vertical-align: top;
  }
  .merchant-invoice-print-charges td:first-child {
    padding-right: 16pt;
    color: var(--merchant-invoice-print-ink-soft);
    text-align: left;
    overflow-wrap: anywhere;
    word-break: break-word;
  }
  .merchant-invoice-print-charges td:last-child {
    width: 38%;
    color: var(--merchant-invoice-print-ink);
    font-variant-numeric: tabular-nums;
    text-align: right;
    white-space: nowrap;
  }
  .merchant-invoice-print-charges .merchant-invoice-print-total-row td {
    padding-top: 11pt;
    padding-bottom: 11pt;
    border-top: 2pt solid var(--merchant-invoice-print-accent);
    border-bottom: 2pt solid var(--merchant-invoice-print-accent);
    color: var(--merchant-invoice-print-ink);
    font-weight: 700;
  }
  .merchant-invoice-print-charges .merchant-invoice-print-total-row td:first-child {
    font-size: 12pt;
  }
  .merchant-invoice-print-charges .merchant-invoice-print-total-row td:last-child {
    font-size: 15pt;
  }
  .merchant-invoice-print-footer {
    margin-top: 16pt !important;
    padding-top: 8pt;
    border-top: 0.75pt solid var(--merchant-invoice-print-rule-soft);
    color: var(--merchant-invoice-print-muted);
    font-size: 8.5pt;
    line-height: 1.5;
    break-inside: avoid;
    page-break-inside: avoid;
  }
}
`}</style>
      <article className="merchant-invoice-print-page">
        <header className="merchant-invoice-print-header">
          <div className="merchant-invoice-print-header-main">
            <p className="merchant-invoice-print-brand">Tenantify</p>
            <h1 className="merchant-invoice-print-title">Hóa đơn dịch vụ</h1>
          </div>
          <div className="merchant-invoice-print-header-meta">
            <p className="merchant-invoice-print-label">Số hóa đơn</p>
            <p className="merchant-invoice-print-invoice-number">
              {detail.invoice_number || `#${detail.id}`}
            </p>
            <p className="merchant-invoice-print-sandbox">
              Môi trường: Sandbox (mô phỏng)
            </p>
          </div>
        </header>

        <dl className="merchant-invoice-print-metadata">
          <div className="merchant-invoice-print-metadata-item">
            <dt>Cửa hàng</dt>
            <dd>{shopName}</dd>
          </div>
          <div className="merchant-invoice-print-metadata-item">
            <dt>Gói cước</dt>
            <dd>{detail.plan?.name?.trim() || "—"}</dd>
          </div>
          <div className="merchant-invoice-print-metadata-item">
            <dt>Kỳ thanh toán</dt>
            <dd>
              {formatBillingDate(detail.billing_start)} –{" "}
              {formatBillingDate(detail.billing_end)}
            </dd>
          </div>
          <div className="merchant-invoice-print-metadata-item">
            <dt>Trạng thái</dt>
            <dd>
              {MERCHANT_INVOICE_STATUS[detail.status || ""] ??
                detail.status ??
                "—"}
            </dd>
          </div>
          <div className="merchant-invoice-print-metadata-item">
            <dt>Đã thanh toán lúc</dt>
            <dd>{formatBillingDateTime(detail.paid_at)}</dd>
          </div>
          <div className="merchant-invoice-print-metadata-item">
            <dt>Hạn thanh toán</dt>
            <dd>{formatBillingDateTime(detail.expires_at)}</dd>
          </div>
        </dl>

        <table className="merchant-invoice-print-charges">
          <tbody>
            <tr>
              <td>Giá gói</td>
              <td>{formatBillingMoney(detail.subtotal ?? detail.amount)}</td>
            </tr>
            <tr>
              <td>
                Giảm giá{detail.coupon_code ? ` (${detail.coupon_code})` : ""}
              </td>
              <td>{formatBillingMoney(detail.discount_amount)}</td>
            </tr>
            <tr className="merchant-invoice-print-total-row">
              <td>Tổng thanh toán</td>
              <td>{formatBillingMoney(detail.amount)}</td>
            </tr>
          </tbody>
        </table>

        <p className="merchant-invoice-print-footer">
          Đây là hóa đơn dịch vụ mô phỏng (sandbox), không phải giao dịch tiền
          thật.
        </p>
      </article>
    </div>
  );
}

function SubscriptionInvoicePaymentContent({ invoiceId }: { invoiceId: string }) {
  const searchParams = useSearchParams();
  const onboarding = searchParams.get("onboarding") === "1";
  const access = useAdminAccess();
  const { loading, role, tenantId, tenantName } = access;
  const token = useAccessToken();
  const isOwner =
    typeof role === "string" && role.toLowerCase() === "owner";
  const validInvoiceId = /^\d+$/.test(invoiceId);
  const enabled =
    !loading &&
    isOwner &&
    Boolean(token) &&
    Boolean(tenantId) &&
    validInvoiceId;

  const payment = useSubscriptionInvoicePayment({
    invoiceId,
    tenantId,
    enabled,
  });

  const detail = payment.detail;
  const instructions = detail?.payment_instructions ?? null;
  const isPendingDetail = detail?.status === "pending";
  const expiresAtValue = detail?.expires_at ?? instructions?.expires_at;
  const [expiryTick, setExpiryTick] = useState(0);

  useEffect(() => {
    if (!isPendingDetail || !expiresAtValue) return;
    const expiresAtMs = Date.parse(expiresAtValue);
    if (!Number.isFinite(expiresAtMs)) return;
    const remaining = expiresAtMs - Date.now();
    if (remaining <= 0) return;
    const timer = window.setTimeout(
      () => setExpiryTick((tick) => tick + 1),
      Math.min(remaining, MAX_EXPIRY_TIMEOUT_MS),
    );
    return () => window.clearTimeout(timer);
  }, [isPendingDetail, expiresAtValue, expiryTick]);

  const paymentExpired = isPendingDetail && isPaymentExpired(expiresAtValue);
  const displayStatus = detail
    ? paymentExpired
      ? "expired"
      : detail.status
    : null;
  const shopName =
    detail?.tenant?.name?.trim() ||
    tenantName?.trim() ||
    detail?.tenant_id ||
    tenantId ||
    "—";
  const detailErrorMessage = payment.detailQuery.isError
    ? readApiError(
        payment.detailQuery.error,
        "Không thể tải hóa đơn dịch vụ.",
      ).message
    : null;
  const statusOptions = detail
    ? MERCHANT_INVOICE_STATUS[displayStatus || ""] ?? displayStatus ?? "—"
    : null;

  const handleFinishOnboarding = () => {
    if (!onboarding || !tenantId) return;
    if (detail?.tenant_id && detail.tenant_id !== tenantId) return;
    clearCreateStoreResumeForTenant(detail?.tenant_id || tenantId);
  };

  const handlePrint = () => {
    if (!detail || detail.status !== "paid") return;
    try {
      window.print();
    } catch (error: unknown) {
      console.error(
        "[admin/subscription] print invoice error",
        error instanceof Error ? error.message : "unknown error",
      );
    }
  };

  return (
    <section className="mx-auto w-full max-w-6xl space-y-5">
      <Link
        href={onboarding ? "/auth/create-store?resume=plan" : "/admin/subscription"}
        className="inline-flex min-h-10 items-center gap-1.5 text-sm font-medium text-[var(--app-muted-foreground)] hover:text-[var(--app-card-foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        {onboarding ? "Chọn gói cước" : "Gói cước & thanh toán"}
      </Link>

      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--app-primary)]">
            Gói cước &amp; thanh toán
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[var(--app-card-foreground)]">
            Hóa đơn dịch vụ
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-[var(--app-muted-foreground)]">
            Xác nhận thông tin hóa đơn dịch vụ, thanh toán sandbox và trạng thái
            thanh toán của cửa hàng đang chọn.
          </p>
          {detail ? (
            <p className="mt-2 break-all font-mono text-sm font-semibold text-[var(--app-card-foreground)]">
              {detail.invoice_number || `#${detail.id}`}
            </p>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {detail && statusOptions ? (
            <span
              className={cn(
                "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset",
                statusBadgeClass(displayStatus),
              )}
            >
              {statusOptions}
            </span>
          ) : null}
          {detail ? (
            <span className="inline-flex items-center rounded-full border border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] px-2.5 py-0.5 text-xs font-semibold text-[var(--app-warning)]">
              Sandbox
            </span>
          ) : null}
          <button
            type="button"
            onClick={() => void payment.refreshDetail()}
            disabled={!enabled || payment.detailQuery.isFetching}
            className={buttonSecondary}
          >
            <RefreshCw
              className={cn(
                "h-3.5 w-3.5",
                payment.detailQuery.isFetching && "animate-spin",
              )}
              aria-hidden="true"
            />
            Làm mới
          </button>
        </div>
      </header>

      {loading ? (
        <div className="admin-card p-6" role="status" aria-live="polite">
          <p className="text-sm text-[var(--app-muted-foreground)]">
            Đang kiểm tra quyền truy cập…
          </p>
        </div>
      ) : !isOwner ? (
        <div className="admin-card p-6">
          <p className="text-sm text-[var(--app-card-foreground)]">
            Chỉ chủ cửa hàng có thể xem hóa đơn dịch vụ và thanh toán của cửa
            hàng.
          </p>
        </div>
      ) : !token ? (
        <div className="admin-card p-6">
          <p role="alert" className="text-sm text-[var(--app-danger)]">
            Không thể xác thực phiên đăng nhập. Vui lòng đăng nhập lại.
          </p>
        </div>
      ) : !tenantId ? (
        <div className="admin-card p-6">
          <p className="text-sm text-[var(--app-card-foreground)]">
            Chưa xác định được cửa hàng đang chọn. Hãy chọn cửa hàng trước khi
            xem hóa đơn dịch vụ.
          </p>
        </div>
      ) : !validInvoiceId ? (
        <div className="admin-card p-6">
          <p role="alert" className="text-sm text-[var(--app-danger)]">
            Mã hóa đơn không hợp lệ.
          </p>
        </div>
      ) : payment.detailQuery.isPending ? (
        <div className="admin-card p-6" role="status" aria-live="polite">
          <p className="text-sm text-[var(--app-muted-foreground)]">
            Đang tải hóa đơn dịch vụ…
          </p>
        </div>
      ) : payment.detailQuery.isError ? (
        <div className="admin-card space-y-3 p-6">
          <p role="alert" className="text-sm text-[var(--app-danger)]">
            {detailErrorMessage}
          </p>
          <button
            type="button"
            onClick={() => void payment.refreshDetail()}
            className={buttonSecondary}
          >
            Thử lại
          </button>
        </div>
      ) : !detail ? (
        <div className="admin-card p-6">
          <p className="text-sm text-[var(--app-muted-foreground)]">
            Không tìm thấy hóa đơn dịch vụ.
          </p>
        </div>
      ) : payment.isTenantMismatch ? (
        <div
          role="alert"
          className="admin-card border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] p-6 text-sm text-[var(--app-warning)]"
        >
          Hóa đơn này không thuộc cửa hàng đang chọn. Thông tin thanh toán đã
          được ẩn để tránh thao tác nhầm cửa hàng.
        </div>
      ) : (
        <>
          <div className="grid gap-6 lg:grid-cols-[1.05fr_0.95fr]">
            <section
              aria-labelledby="invoice-breakdown-heading"
              className="admin-card p-6"
            >
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--app-accent)] text-[var(--app-accent-foreground)]">
                  <FileText className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <h2
                    id="invoice-breakdown-heading"
                    className="text-base font-semibold text-[var(--app-card-foreground)]"
                  >
                    Chi tiết hóa đơn dịch vụ
                  </h2>
                  <p className="mt-1 text-sm text-[var(--app-muted-foreground)]">
                    Cửa hàng, gói cước và kỳ thanh toán được ghi nhận trên hóa
                    đơn này.
                  </p>
                </div>
              </div>

              <dl className="mt-5 grid gap-4 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-xs font-medium uppercase tracking-wide text-[var(--app-muted-foreground)]">
                    Cửa hàng
                  </dt>
                  <dd className="mt-0.5 inline-flex items-start gap-1.5 font-medium text-[var(--app-card-foreground)]">
                    <Store
                      className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--app-muted-foreground)]"
                      aria-hidden="true"
                    />
                    <span className="break-words">{shopName}</span>
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium uppercase tracking-wide text-[var(--app-muted-foreground)]">
                    Gói cước
                  </dt>
                  <dd className="mt-0.5 font-medium text-[var(--app-card-foreground)]">
                    {detail.plan?.name?.trim() || "—"}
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
                    Hạn thanh toán
                  </dt>
                  <dd className="mt-0.5 text-[var(--app-card-foreground)]">
                    {formatBillingDateTime(detail.expires_at)}
                  </dd>
                </div>
                {detail.created_at ? (
                  <div>
                    <dt className="text-xs font-medium uppercase tracking-wide text-[var(--app-muted-foreground)]">
                      Ngày tạo
                    </dt>
                    <dd className="mt-0.5 text-[var(--app-card-foreground)]">
                      {formatBillingDateTime(detail.created_at)}
                    </dd>
                  </div>
                ) : null}
                {detail.paid_at ? (
                  <div>
                    <dt className="text-xs font-medium uppercase tracking-wide text-[var(--app-muted-foreground)]">
                      Đã thanh toán lúc
                    </dt>
                    <dd className="mt-0.5 text-[var(--app-card-foreground)]">
                      {formatBillingDateTime(detail.paid_at)}
                    </dd>
                  </div>
                ) : null}
              </dl>

              <div className="mt-6 rounded-2xl border border-[var(--app-border)] bg-[var(--app-muted)] p-5">
                <h3 className="text-sm font-semibold text-[var(--app-card-foreground)]">
                  Khoản phí dịch vụ
                </h3>
                <dl className="mt-3 space-y-2 text-sm">
                  <div className="flex items-start justify-between gap-4">
                    <dt className="text-[var(--app-muted-foreground)]">
                      Giá gói
                    </dt>
                    <dd className="text-right font-medium tabular-nums text-[var(--app-card-foreground)]">
                      {formatBillingMoney(detail.subtotal ?? detail.amount)}
                    </dd>
                  </div>
                  <div className="flex items-start justify-between gap-4">
                    <dt className="text-[var(--app-muted-foreground)]">
                      Giảm giá
                      {detail.coupon_code ? ` (${detail.coupon_code})` : ""}
                    </dt>
                    <dd className="text-right font-medium tabular-nums text-[var(--app-card-foreground)]">
                      {formatBillingMoney(detail.discount_amount)}
                    </dd>
                  </div>
                  {Number(detail.refunded_amount ?? 0) > 0 ? (
                    <div className="flex items-start justify-between gap-4">
                      <dt className="text-[var(--app-muted-foreground)]">
                        Đã hoàn
                      </dt>
                      <dd className="text-right font-medium tabular-nums text-[var(--app-card-foreground)]">
                        {formatBillingMoney(detail.refunded_amount)}
                      </dd>
                    </div>
                  ) : null}
                  <div className="flex items-start justify-between gap-4 border-t border-[var(--app-border)] pt-3">
                    <dt className="font-semibold text-[var(--app-card-foreground)]">
                      Tổng thanh toán
                    </dt>
                    <dd className="text-right text-base font-semibold tabular-nums text-[var(--app-card-foreground)]">
                      {formatBillingMoney(detail.amount)}
                    </dd>
                  </div>
                </dl>
              </div>

              {detail.notes?.trim() ? (
                <p className="mt-4 whitespace-pre-line rounded-xl border border-[var(--app-border)] bg-[var(--app-card)] px-3 py-2 text-xs text-[var(--app-muted-foreground)]">
                  {detail.notes}
                </p>
              ) : null}
            </section>

            <section
              aria-labelledby="invoice-payment-heading"
              className="admin-card p-6"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2
                    id="invoice-payment-heading"
                    className="text-base font-semibold text-[var(--app-card-foreground)]"
                  >
                    {detail.status === "pending"
                      ? paymentExpired
                        ? "Hóa đơn đã hết hạn"
                        : "Thanh toán mô phỏng"
                      : detail.status === "paid"
                        ? "Hóa đơn đã thanh toán"
                        : detail.status === "expired"
                          ? "Hóa đơn đã hết hạn"
                          : detail.status === "cancelled"
                            ? "Hóa đơn đã hủy"
                            : "Tình trạng thanh toán"}
                  </h2>
                  <p className="mt-1 text-sm text-[var(--app-muted-foreground)]">
                    {detail.status === "pending"
                      ? paymentExpired
                        ? "Hóa đơn đã quá hạn thanh toán; không thể dùng mã QR hoặc giả lập thanh toán."
                        : "Dùng nút Giả lập thanh toán hoặc mã QR thử nghiệm bên dưới."
                      : detail.status === "paid"
                        ? "Hệ thống đã xác nhận thanh toán sandbox cho hóa đơn này."
                        : detail.status === "expired"
                          ? "Hóa đơn đã hết hạn thanh toán và không còn khả dụng."
                        : detail.status === "cancelled"
                          ? "Hóa đơn đã bị hủy và không thể thanh toán. Lịch sử hóa đơn vẫn được giữ lại."
                          : "Hóa đơn không còn khả dụng để thanh toán."}
                  </p>
                </div>
                {detail.environment && detail.environment !== "sandbox" ? (
                  <span className="inline-flex items-center rounded-full border border-[var(--app-border)] bg-[var(--app-muted)] px-2.5 py-0.5 text-xs font-medium text-[var(--app-muted-foreground)]">
                    {detail.environment}
                  </span>
                ) : null}
              </div>

              {detail.status === "pending" ? (
                paymentExpired ? (
                  <div
                    role="alert"
                    className="mt-5 rounded-2xl border border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] p-5 text-sm text-[var(--app-warning)]"
                  >
                    Hóa đơn đã hết hạn thanh toán. Không hiển thị mã QR hoặc
                    cho phép giả lập thanh toán; bấm “Làm mới” để kiểm tra lại.
                  </div>
                ) : (
                  <div className="mt-5 space-y-5">
                    <div
                      role="note"
                      className="flex items-start gap-2.5 rounded-xl border border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] px-4 py-3 text-sm text-[var(--app-warning)]"
                    >
                      <ShieldCheck
                        className="mt-0.5 h-4 w-4 shrink-0"
                        aria-hidden="true"
                      />
                      <p className="font-semibold">
                        Chỉ dùng để thử nghiệm. Không chuyển tiền thật.
                      </p>
                    </div>

                    {detail.can_simulate === true ? (
                      <div className="rounded-2xl border border-[var(--app-info-border)] bg-[var(--app-info-bg)] p-4">
                        <div className="flex flex-wrap items-start gap-3">
                          <FlaskConical
                            className="mt-0.5 h-5 w-5 shrink-0 text-[var(--app-info)]"
                            aria-hidden="true"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-semibold text-[var(--app-info)]">
                              Mô phỏng thanh toán
                            </p>
                            <button
                              type="button"
                              onClick={payment.handleSimulate}
                              disabled={
                                payment.simulateMutation.isPending ||
                                payment.simulationRequested
                              }
                              className={cn(
                                buttonPrimary,
                                "mt-3 w-full sm:w-auto",
                              )}
                            >
                              {payment.simulateMutation.isPending ||
                              payment.simulationRequested ? (
                                <Loader2
                                  className="h-4 w-4 animate-spin"
                                  aria-hidden="true"
                                />
                              ) : (
                                <QrCode className="h-4 w-4" aria-hidden="true" />
                              )}
                              {payment.simulateMutation.isPending
                                ? "Đang gửi yêu cầu…"
                                : payment.simulationRequested
                                  ? "Đang chờ xác nhận…"
                                  : "Giả lập thanh toán"}
                            </button>
                            {payment.simulationRequested ? (
                              <p
                                role="status"
                                aria-live="polite"
                                className="mt-2 text-xs leading-5 text-[var(--app-info)]"
                              >
                                Hóa đơn chỉ chuyển sang đã thanh toán khi hệ
                                thống xác nhận.
                              </p>
                            ) : null}
                          </div>
                        </div>
                      </div>
                    ) : (
                      <p
                        role="status"
                        className="rounded-xl border border-[var(--app-border)] bg-[var(--app-muted)] px-3 py-2 text-xs text-[var(--app-muted-foreground)]"
                      >
                        Hiện chưa thể giả lập thanh toán cho hóa đơn này.
                      </p>
                    )}

                    {payment.simulateError ? (
                      <p
                        role="alert"
                        className="text-sm text-[var(--app-danger)]"
                      >
                        {payment.simulateError}
                      </p>
                    ) : null}

                    {detail.payment_instructions_available === true &&
                    instructions ? (
                      <PaymentInstructionsBlock
                        key={instructions.qr_url || "no-qr"}
                        detail={detail}
                        instructions={instructions}
                      />
                    ) : detail.payment_instructions_available === false ? (
                      <p
                        role="status"
                        className="rounded-xl border border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] px-4 py-3 text-sm text-[var(--app-warning)]"
                      >
                        Backend chưa cấu hình tài khoản ngân hàng sandbox cho
                        VietQR nên chưa có hướng dẫn thanh toán. Hệ thống không
                        hiển thị mã giả.
                      </p>
                    ) : (
                      <p
                        role="status"
                        className="text-sm text-[var(--app-muted-foreground)]"
                      >
                        Chưa có hướng dẫn thanh toán cho hóa đơn này. Bấm “Làm
                        mới” để kiểm tra lại.
                      </p>
                    )}

                    <p
                      role="status"
                      aria-live="polite"
                      className="text-xs text-[var(--app-muted-foreground)]"
                    >
                      {payment.detailQuery.isFetching
                        ? "Đang kiểm tra trạng thái thanh toán…"
                        : payment.isPollingPaused
                          ? "Đã tạm dừng tự động kiểm tra sau 60 giây. Bấm “Làm mới” để tiếp tục."
                          : "Trạng thái được tự động kiểm tra mỗi 4 giây."}
                    </p>
                  </div>
                )
              ) : detail.status === "paid" ? (
                <div className="mt-5 space-y-4">
                  <div
                    role="status"
                    className="rounded-2xl border border-[var(--app-success-border)] bg-[var(--app-success-bg)] p-5"
                  >
                    <div className="flex items-start gap-3">
                      <ShieldCheck
                        className="mt-0.5 h-5 w-5 shrink-0 text-[var(--app-success)]"
                        aria-hidden="true"
                      />
                      <div>
                        <h3 className="text-sm font-semibold text-[var(--app-success)]">
                          Thanh toán thành công
                        </h3>
                        <p className="mt-1 text-sm text-[var(--app-success)]">
                          Hóa đơn{" "}
                          <span className="font-mono font-semibold">
                            {detail.invoice_number || `#${detail.id}`}
                          </span>{" "}
                          đã được xác nhận thanh toán.
                        </p>
                        <p className="mt-1 text-xs text-[var(--app-success)]">
                          Số tiền: {formatBillingMoney(detail.amount)}
                          {detail.paid_at
                            ? ` · Đã ghi nhận lúc ${formatBillingDateTime(detail.paid_at)}`
                            : ""}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {onboarding ? (
                      <Link
                        href="/admin"
                        onClick={handleFinishOnboarding}
                        className={cn(
                          buttonPrimary,
                          "w-full no-underline sm:w-auto",
                        )}
                      >
                        Hoàn tất thiết lập
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </Link>
                    ) : null}
                    <button
                      type="button"
                      onClick={handlePrint}
                      className={buttonSecondary}
                    >
                      <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                      In hóa đơn
                    </button>
                    {detail.can_download_pdf === true ? (
                      <button
                        type="button"
                        onClick={() => void payment.handleDownloadPdf()}
                        disabled={payment.pdfBusy}
                        className={buttonSecondary}
                      >
                        {payment.pdfBusy ? (
                          <Loader2
                            className="h-3.5 w-3.5 animate-spin"
                            aria-hidden="true"
                          />
                        ) : (
                          <Download
                            className="h-3.5 w-3.5"
                            aria-hidden="true"
                          />
                        )}
                        {payment.pdfBusy ? "Đang tải PDF…" : "Tải PDF"}
                      </button>
                    ) : null}
                  </div>

                  {payment.pdfError ? (
                    <p
                      role="alert"
                      className="text-sm text-[var(--app-danger)]"
                    >
                      {payment.pdfError}
                    </p>
                  ) : null}
                </div>
              ) : (
                <div
                  role="alert"
                  className="mt-5 rounded-2xl border border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] p-5 text-sm text-[var(--app-danger)]"
                >
                  {detail.status === "failed"
                    ? "Thanh toán hóa đơn dịch vụ thất bại. Vui lòng tạo hóa đơn mới hoặc liên hệ hỗ trợ."
                    : detail.status === "expired"
                      ? "Hóa đơn dịch vụ đã hết hạn thanh toán. Vui lòng tạo hóa đơn mới để tiếp tục."
                    : detail.status === "cancelled"
                      ? "Hóa đơn dịch vụ đã bị hủy và không thể thanh toán. Lịch sử hóa đơn vẫn được lưu."
                      : "Hóa đơn đang ở trạng thái không thể thanh toán."}
                </div>
              )}
            </section>
          </div>

          {detail.status === "paid" ? (
            <InvoicePrintSheet detail={detail} shopName={shopName} />
          ) : null}
        </>
      )}
    </section>
  );
}

export default function SubscriptionInvoicePaymentPage({
  invoiceId,
}: {
  invoiceId: string;
}) {
  return (
    <Suspense
      fallback={
        <section className="mx-auto w-full max-w-6xl space-y-5">
          <div className="admin-card p-6" role="status" aria-live="polite">
            <p className="text-sm text-[var(--app-muted-foreground)]">
              Đang tải hóa đơn dịch vụ…
            </p>
          </div>
        </section>
      }
    >
      <SubscriptionInvoicePaymentContent invoiceId={invoiceId} />
    </Suspense>
  );
}
