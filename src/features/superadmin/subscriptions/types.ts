export type FilterValue = "all" | "active" | "expiring" | "expired";

export type SubscriptionRow = {
  id: number;
  status: string;
  starts_at: string | null;
  expires_at: string | null;
  tenant: { id: string; name: string } | null;
  plan: { id: number; name: string } | null;
};

export type RenewPreviewInvoice = {
  id: number;
  invoice_number: string;
  amount: string;
  billing_start: string;
  billing_end: string;
};

export type RenewPreview = {
  billing_start: string;
  billing_end: string;
  amount: string;
  preview_token: string;
  invoices: RenewPreviewInvoice[];
};

export type HistoryEntry = {
  id?: string | number;
  status?: string | null;
  plan?: string | { name?: string | null; price?: string | number | null } | null;
  starts_at?: string | null;
  ends_at?: string | null;
  trial_ends_at?: string | null;
  cancelled_at?: string | null;
};

export const SUBSCRIPTION_PER_PAGE = 15;

export const SUBSCRIPTION_FILTER_OPTIONS: ReadonlyArray<{ value: FilterValue; label: string }> = [
  { value: "all", label: "Tất cả" },
  { value: "active", label: "Đang hoạt động" },
  { value: "expiring", label: "Sắp hết hạn trong 7 ngày" },
  { value: "expired", label: "Đã hết hạn" },
];

const DATE_TIME_FORMATTER = new Intl.DateTimeFormat("vi-VN", {
  timeZone: "Asia/Ho_Chi_Minh",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});

export function formatSubscriptionDate(value: string | null, fallback: string): string {
  if (!value) return fallback;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return fallback;
  return DATE_TIME_FORMATTER.format(date);
}

export const historyStatusLabel = (entry: HistoryEntry): string => {
  if (typeof entry.plan === "string") return entry.plan;
  return entry.plan?.name?.trim() || "—";
};

export const SUBSCRIPTION_STATUS_FILTER_OPTIONS = [
  { value: "", label: "Tất cả trạng thái đăng ký" },
  { value: "active", label: "Đang hiệu lực" },
  { value: "trialing", label: "Dùng thử" },
  { value: "past_due", label: "Quá hạn thanh toán" },
  { value: "cancelled", label: "Đã hủy" },
  { value: "suspended", label: "Tạm ngưng" },
  { value: "expired", label: "Đã hết hạn" },
] as const;
