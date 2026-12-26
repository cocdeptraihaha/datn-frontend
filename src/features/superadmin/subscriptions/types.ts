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

export const SUBSCRIPTION_PER_PAGE = 10;

export type SubscriptionFilterOption = {
  value: string;
  label: string;
  filter: FilterValue;
  status: string;
};

export const SUBSCRIPTION_FILTER_OPTIONS: ReadonlyArray<SubscriptionFilterOption> = [
  { value: "all", label: "Tất cả", filter: "all", status: "" },
  { value: "filter:active", label: "Đang hiệu lực", filter: "active", status: "" },
  { value: "status:trialing", label: "Dùng thử", filter: "all", status: "trialing" },
  { value: "filter:expiring", label: "Sắp hết hạn trong 7 ngày", filter: "expiring", status: "" },
  { value: "status:past_due", label: "Quá hạn thanh toán", filter: "all", status: "past_due" },
  { value: "status:cancelled", label: "Đã hủy", filter: "all", status: "cancelled" },
  { value: "status:suspended", label: "Tạm ngưng", filter: "all", status: "suspended" },
  { value: "filter:expired", label: "Đã hết hạn", filter: "expired", status: "" },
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
