import { formatMoney } from "@/lib/format";

export type AnalyticsPayload = {
  period?: {
    from?: string | null;
    to?: string | null;
    timezone?: string | null;
    currency?: string | null;
    generated_at?: string | null;
  } | null;
  kpis?: {
    tenants?: {
      total?: number | null;
      new_in_period?: number | null;
      active?: number | null;
      suspended?: number | null;
      status_breakdown?: Record<string, number> | null;
    } | null;
    users?: { total_central_accounts?: number | null; new_in_period?: number | null } | null;
    subscriptions?: {
      states?: Record<string, number> | null;
      plan_distribution?: Record<string, number> | null;
      mrr?: number | null;
      arr?: number | null;
      arpu_per_paid_shop?: number | null;
      paid_shops?: number | null;
      note?: string | null;
    } | null;
    retention?: {
      paid_shops_at_period_start?: number | null;
      retained_shops?: number | null;
      churn_rate?: number | null;
      retention_rate?: number | null;
      note?: string | null;
    } | null;
    trial_to_paid?: {
      cohort?: number | null;
      converted?: number | null;
      rate?: number | null;
      note?: string | null;
    } | null;
    saas_revenue?: {
      collected_net_in_period?: number | null;
      paid_invoices?: number | null;
      environment?: string | null;
      note?: string | null;
    } | null;
    support?: {
      open_tickets?: number | null;
      resolved_in_period?: number | null;
      avg_resolution_hours?: number | null;
    } | null;
    commerce?: {
      available?: boolean;
      partial?: boolean;
      tenants_measured?: number | null;
      tenants_unavailable?: number | null;
      orders?: number | null;
      gmv?: number | null;
      aov?: number | null;
      note?: string | null;
    } | null;
  } | null;
  partial_sources?: string[] | null;
};

export type AnalyticsRangePreset = "30d" | "90d" | "12m" | "custom" | "all";

export const ANALYTICS_RANGE_OPTIONS: ReadonlyArray<{ value: AnalyticsRangePreset; label: string }> = [
  { value: "30d", label: "30 ngày gần nhất" },
  { value: "90d", label: "90 ngày gần nhất" },
  { value: "12m", label: "12 tháng gần nhất" },
  { value: "custom", label: "Khoảng tùy chọn" },
  { value: "all", label: "Khoảng mặc định (30 ngày)" },
];

export const ANALYTICS_STATE_LABELS: Record<string, string> = {
  active_paid: "Đang hiệu lực (trả phí)",
  active_free: "Đang hiệu lực (miễn phí)",
  trialing: "Dùng thử",
  expired: "Hết hạn",
  cancelled: "Đã hủy",
  none: "Chưa gán gói",
};

export const analyticsToIsoDate = (date: Date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

export const analyticsRangeParams = (
  preset: AnalyticsRangePreset,
  customFrom: string,
  customTo: string,
) => {
  if (preset === "all") return {} as Record<string, string>;
  if (preset === "custom") {
    const params: Record<string, string> = {};
    if (customFrom) params.from = customFrom;
    if (customTo) params.to = customTo;
    return params;
  }
  const today = new Date();
  const start = new Date(today);
  if (preset === "30d") start.setDate(today.getDate() - 30);
  else if (preset === "90d") start.setDate(today.getDate() - 90);
  else start.setMonth(today.getMonth() - 12);
  return { from: analyticsToIsoDate(start), to: analyticsToIsoDate(today) };
};

export const percentText = (value?: number | null): string | undefined =>
  value === null || value === undefined
    ? undefined
    : `${(value * 100).toLocaleString("vi-VN", { maximumFractionDigits: 1 })}%`;

export const numberText = (value?: number | null): string | undefined =>
  value === null || value === undefined ? undefined : value.toLocaleString("vi-VN");

export const moneyText = (value?: number | null): string | undefined =>
  value === null || value === undefined ? undefined : formatMoney(value);

export const parseExportFilename = (disposition: string | undefined): string | null => {
  if (!disposition) return null;
  const match = /filename="?([^";]+)"?/i.exec(disposition);
  return match?.[1] ?? null;
};
