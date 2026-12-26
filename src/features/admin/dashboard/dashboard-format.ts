export interface KpiValue {
  value: number;
  change: number | null;
  previous_value?: number;
}

export interface RecentOrder {
  id: number;
  order_number: string;
  customer_name: string;
  payment_method: string;
  grand_total: string | number;
  status: string;
  created_at: string;
}

/**
 * Authoritative measures from the backend. All values are whole đồng and
 * already exclude sandbox money; the UI labels them exactly and never re-sums
 * them from order rows.
 */
export interface DashboardMeasures {
  window_days: number;
  booked_orders: number;
  goods_revenue_dong: number;
  refunded_dong?: number;
  handover_rule: string;
  real_receipt_dong: number;
  cod_remitted_dong: number;
  bank_received_dong: number;
  sandbox_received_dong: number;
  sandbox_excluded_from_real: boolean;
  cod_pending_remittance_dong: number;
  sandbox_orders: number;
  open_reconciliations: number;
  legacy_unmeasured_orders: number;
  undated_delivered_orders: number;
  tax_status: string;
}

export type DashboardGroupBy = "day" | "month" | "quarter" | "year";

export interface DashboardReportRange {
  from: string;
  to: string;
  group_by: DashboardGroupBy;
  group_label?: string;
  days: number;
  label: string;
  previous_from: string;
  previous_to: string;
  previous_label: string;
}

export interface DashboardData {
  range?: DashboardReportRange;
  generated_at?: string;
  action_counts?: { open_orders: number; low_stock_items: number; low_stock_threshold: number; open_reconciliations: number };
  kpis: {
    total_revenue: KpiValue;
    total_orders: KpiValue;
    total_customers: KpiValue;
    total_receipts?: KpiValue;
    low_stock_items: KpiValue;
  };
  revenue_trend: Array<{ date: string; label?: string; revenue: number; orders: number }>;
  customer_trend: Array<{ date: string; label?: string; total: number }>;
  status_counts: Record<string, number>;
  recent_orders: RecentOrder[];
  top_products: Array<{
    product_name: string;
    total_sold: number;
    revenue: number;
  }>;
  measures?: DashboardMeasures;
}

const money = new Intl.NumberFormat("vi-VN", {
  style: "currency",
  currency: "VND",
  maximumFractionDigits: 0,
});

export const formatMoney = (value: number | string) =>
  money.format(Number(value ?? 0));

export const formatDate = (value: string) =>
  new Date(value).toLocaleDateString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "Asia/Ho_Chi_Minh",
  });

export const trendName = (date: string) =>
  `${date.slice(8, 10)}/${date.slice(5, 7)}`;
