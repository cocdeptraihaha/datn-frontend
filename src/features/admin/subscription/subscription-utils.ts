import {
  formatBillingDateTime,
  type MerchantPlan,
  type MerchantSubscriptionRecord,
} from "@/components/admin/MerchantBillingCards";
import {
  readApiErrorDetails,
  type ApiErrorDetails,
} from "@/features/subscription/api-error";

export type RenewalReminder = {
  days_left: number;
  milestone_days: 7 | 3 | 1;
  ends_at: string;
};

export type SubscriptionPayload = {
  subscription?: MerchantSubscriptionRecord | null;
  status?: string | null;
  renewal_reminders_enabled?: boolean;
  can_manage_renewal_reminders?: boolean;
  renewal_reminder?: RenewalReminder | null;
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

export const DEFAULT_INVOICE_STATUS_FILTER = "active";

export const INVOICE_STATUS_OPTIONS = [
  { value: "", label: "Tất cả trạng thái" },
  { value: "active", label: "Chờ thanh toán và đã thanh toán" },
  { value: "pending", label: "Chờ thanh toán" },
  { value: "paid", label: "Đã thanh toán" },
  { value: "expired", label: "Đã hết hạn" },
  { value: "failed", label: "Thất bại" },
  { value: "cancelled", label: "Đã hủy" },
] as const;
export const PAGE_SIZE = 10;
export const isPaidPlan = (plan?: MerchantPlan | null): boolean => {
  if (!plan) return false;
  const price =
    typeof plan.price === "number" ? plan.price : Number(plan.price ?? 0);
  return Number.isFinite(price) && price > 0;
};

export const isRenewableSubscriptionStatus = (
  status?: string | null,
): boolean => status === "active" || status === "trialing";

export const formatRenewalReminderMessage = (
  reminder: RenewalReminder,
): string =>
  `Gói cước sắp đến hạn gia hạn: còn ${reminder.days_left} ngày (mốc nhắc ${reminder.milestone_days} ngày), hết hạn lúc ${formatBillingDateTime(reminder.ends_at)}.`;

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
    case "cancelled":
      return "bg-[var(--app-danger-bg)] text-[var(--app-danger)] ring-[var(--app-danger-border)]";
    default:
      return "bg-[var(--app-muted)] text-[var(--app-card-foreground)] ring-[var(--app-border)]";
  }
};

export const buttonSecondary =
  "inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-card)] px-3 text-xs font-medium text-[var(--app-card-foreground)] transition-colors hover:bg-[var(--app-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60";

export const buttonPrimary =
  "inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[var(--app-primary)] px-4 text-sm font-semibold text-[var(--app-primary-foreground)] shadow-sm transition-colors hover:bg-[var(--app-primary-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60";
