export type PlanFeeMonth = { month: string; amount: number };

export type RecentTenant = {
  id: string;
  status: string;
  created_at: string;
  store_name?: string | null;
  data?: { store_name?: string | null } | null;
  domains?: Array<{ domain?: string | null }> | null;
  users?: Array<{ name?: string | null; email?: string | null }> | null;
  active_subscription?: { plan?: { name?: string | null; price?: number } | null } | null;
};

export type PlanBreakdownItem = {
  id: number;
  name: string;
  slug: string;
  price: number;
  subscriptions_count?: number | null;
};

export type GrowthPoint = {
  date?: string | null;
  period?: string | null;
  label?: string | null;
  month?: string | null;
  new_tenants?: number | null;
  tenants?: number | null;
  revenue?: number | null;
  amount?: number | null;
};

export type DashboardAlert = {
  id?: string | number;
  type?: string | null;
  count?: number | null;
  severity?: string | null;
  level?: string | null;
  message?: string | null;
  title?: string | null;
  href?: string | null;
  link?: string | null;
};

export type DashboardMetrics = Record<string, unknown>;

export type DashboardData = {
  metrics?: DashboardMetrics;
  recent_tenants?: RecentTenant[];
  plan_breakdown?: PlanBreakdownItem[];
  plan_fees?: { months?: PlanFeeMonth[] } | null;
  period?: { from?: string | null; to?: string | null; timezone?: string | null } | null;
  subscription_status?: Record<string, number | null> | null;
  growth?: GrowthPoint[] | null;
  alerts?: DashboardAlert[] | null;
  support?: { open_tickets?: number | null; list_filter?: Record<string, string> } | null;
  commerce?: {
    available?: boolean;
    partial?: boolean;
    orders?: number | null;
    gmv?: number | null;
    aov?: number | null;
    note?: string | null;
  } | null;
  saas_revenue?: {
    collected_net_in_period?: number | null;
    paid_invoices?: number | null;
    environment?: string | null;
    note?: string | null;
  } | null;
  data_quality?: { partial_sources?: string[] | null; tenant_status_vs_subscription?: string | null } | null;
  updated_at?: string | null;
  time_range?: { from?: string | null; to?: string | null } | null;
};

export type RangePreset = "30d" | "90d" | "12m" | "custom" | "all";

export const DASHBOARD_RANGE_OPTIONS: ReadonlyArray<{ value: RangePreset; label: string }> = [
  { value: "30d", label: "30 ngày gần nhất" },
  { value: "90d", label: "90 ngày gần nhất" },
  { value: "12m", label: "12 tháng gần nhất" },
  { value: "custom", label: "Khoảng tùy chọn" },
  { value: "all", label: "Toàn bộ thời gian" },
];

export const compactFee = new Intl.NumberFormat("vi-VN", { notation: "compact", maximumFractionDigits: 1 });
export const dashboardNumberFmt = new Intl.NumberFormat("vi-VN");

export const monthLabel = (month: string) => `${month.slice(5, 7)}/${month.slice(0, 4)}`;

export const toIsoDate = (date: Date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

export const rangeParams = (preset: RangePreset, customFrom: string, customTo: string) => {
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
  return { from: toIsoDate(start), to: toIsoDate(today) };
};

export const readNumber = (
  source: Record<string, unknown> | undefined,
  ...keys: string[]
): number | null => {
  if (!source) return null;
  for (const key of keys) {
    const value = source[key];
    if (typeof value === "number" && Number.isFinite(value)) return value;
    if (typeof value === "string" && value.trim() !== "" && Number.isFinite(Number(value))) {
      return Number(value);
    }
  }
  return null;
};

export const alertSummary = (
  alert: DashboardAlert,
): { title: string; text: string; href: string | null; tone: "warning" | "danger" } => {
  const count = typeof alert.count === "number" ? alert.count : null;
  switch (alert.type) {
    case "expired_subscriptions":
      return {
        title: "Đăng ký đã hết hạn",
        text: `${count ?? 0} cửa hàng có đăng ký hết hạn cần đối chiếu danh sách đăng ký.`,
        href: "/superadmin/subscriptions?filter=expired",
        tone: "warning",
      };
    case "suspended_tenants":
      return {
        title: "Cửa hàng đang tạm khóa",
        text: `${count ?? 0} cửa hàng đang bị tạm khóa.`,
        href: "/superadmin/tenants?status=suspended",
        tone: "warning",
      };
    case "open_support_tickets":
      return {
        title: "Yêu cầu hỗ trợ đang mở",
        text: `${count ?? 0} ticket đang mở/chờ xử lý.`,
        href: "/superadmin/support-tickets?status=open",
        tone: count && count > 5 ? "danger" : "warning",
      };
    case "open_system_alerts":
      return {
        title: "Cảnh báo hệ thống đang mở",
        text: `${count ?? 0} cảnh báo hạ tầng chưa được xử lý.`,
        href: "/superadmin/system-health",
        tone: "danger",
      };
    default: {
      const text = alert.message?.trim() || alert.title?.trim() || "Cảnh báo chưa có mô tả.";
      return {
        title: alert.title?.trim() || "Cảnh báo",
        text,
        href: alert.href?.trim() || alert.link?.trim() || null,
        tone: "warning",
      };
    }
  }
};

export const SUB_STATE_LABELS: Record<string, string> = {
  active_paid: "Đang hiệu lực (trả phí)",
  active_free: "Đang hiệu lực (miễn phí)",
  trialing: "Dùng thử",
  expired: "Hết hạn",
  cancelled: "Đã hủy",
  none: "Chưa gán gói",
};
