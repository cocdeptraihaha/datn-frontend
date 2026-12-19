import type {
  MerchantSubscriptionRecord,
} from "@/components/admin/MerchantBillingCards";
import {
  readApiErrorDetails,
  type ApiErrorDetails,
} from "@/features/subscription/api-error";

export type SubscriptionPayload = {
  subscription?: MerchantSubscriptionRecord | null;
  status?: string | null;
};

export type ApiErrorInfo = ApiErrorDetails & { message: string };

export const readApiError = (
  error: unknown,
  fallback: string,
): ApiErrorInfo => {
  const details = readApiErrorDetails(error);
  return {
    status: details.status,
    code: details.code,
    message: details.message?.trim() || fallback,
    fieldErrors: details.fieldErrors,
  };
};

export const INVOICE_STATUS_OPTIONS = [
  { value: "", label: "Tất cả trạng thái" },
  { value: "pending", label: "Chờ thanh toán" },
  { value: "paid", label: "Đã thanh toán" },
  { value: "failed", label: "Thất bại" },
] as const;

export const PAGE_SIZE = 10;

export const intervalLabel = (interval?: string | null): string => {
  if (interval === "year") return "năm";
  if (interval === "week") return "tuần";
  if (interval === "day") return "ngày";
  return "tháng";
};

export const statusBadgeClass = (status?: string | null): string => {
  switch ((status || "").toLowerCase()) {
    case "paid":
    case "active":
      return "bg-[var(--app-accent)] text-[var(--app-accent-foreground)] ring-[var(--app-focus)]";
    case "pending":
    case "trialing":
      return "bg-[var(--app-info-bg)] text-[var(--app-info)] ring-[var(--app-info-border)]";
    case "failed":
    case "expired":
    case "past_due":
      return "bg-[var(--app-danger-bg)] text-[var(--app-danger)] ring-[var(--app-danger-border)]";
    default:
      return "bg-[var(--app-muted)] text-[var(--app-card-foreground)] ring-[var(--app-border)]";
  }
};

export const buttonSecondary =
  "inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-card)] px-3 text-xs font-medium text-[var(--app-card-foreground)] transition-colors hover:bg-[var(--app-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60";

export const buttonPrimary =
  "inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[var(--app-primary)] px-4 text-sm font-semibold text-[var(--app-primary-foreground)] shadow-sm transition-colors hover:bg-[var(--app-primary-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60";
