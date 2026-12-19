import type { PaymentReportRow } from "./types";

export const CATEGORY_LABEL: Record<string, string> = {
  real_receipt: "Tiền thực",
  refunded: "Hoàn tiền",
  awaiting_cod: "COD chờ về",
  sandbox: "Sandbox",
};

export const SOURCE_LABEL: Record<string, string> = {
  cod_remittance: "COD đã nộp",
  cod_collection: "COD đã thu",
  bank_ipn: "Bank Hub IPN",
  sandbox_ipn: "Bank Hub sandbox IPN",
  order_refund: "Hoàn tiền đơn",
  sandbox_refund: "Hoàn tiền sandbox",
};

export const METHOD_LABEL: Record<string, string> = {
  cod: "COD",
  banking: "Chuyển khoản",
  vnpay: "VNPAY",
};

export const STATUS_LABEL: Record<string, string> = {
  pending: "Chờ thanh toán",
  paid: "Đã thanh toán",
  refunded: "Đã hoàn tiền",
};

export const reportSelectClass =
  "w-full rounded-lg border border-[var(--app-border)] bg-[var(--app-card)] px-3 py-2 text-sm text-[var(--app-card-foreground)]";

export const categoryTone = (row: PaymentReportRow): string => {
  if (row.category === "sandbox" || row.is_sandbox) {
    return "bg-[var(--app-muted)] text-[var(--app-muted-foreground)]";
  }
  if (row.category === "refunded") {
    return "bg-[var(--app-danger-bg)] text-[var(--app-danger)]";
  }
  if (row.category === "awaiting_cod") {
    return "bg-[var(--app-warning-bg)] text-[var(--app-warning)]";
  }
  return "bg-[var(--app-success-bg)] text-[var(--app-success)]";
};

export const errorMessage = (error: unknown, fallback: string): string => {
  const data = (
    error as { response?: { data?: { message?: string } } } | null
  )?.response?.data;
  return typeof data?.message === "string" && data.message.trim()
    ? data.message
    : fallback;
};

export function buildPaymentReportParams(
  from: string,
  to: string,
  method: string,
  status: string,
) {
  const params: Record<string, string> = {};
  if (from) params.from = from;
  if (to) params.to = to;
  if (method) params.method = method;
  if (status) params.status = status;
  return params;
}
