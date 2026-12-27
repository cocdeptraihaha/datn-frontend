export type PaymentConnection = {
  connected?: boolean;
  bank_name?: string | null;
  account_last_four?: string | null;
  balances_checked_at?: string | null;
  environment?: string | null;
};

export type ReconciliationIssue = {
  issue?: string | null;
  source?: string | null;
  status?: string | null;
  expected_dong?: number | null;
  received_dong?: number | null;
  created_at?: string | null;
};

export type WebhookFailureSample = {
  id?: string | number;
  status?: string | null;
  response_code?: number | null;
  created_at?: string | null;
};

export type PaymentStats = {
  bank_payments_total?: number | null;
  bank_payments_paid?: number | null;
  bank_payments_amount_dong?: number | null;
  sandbox_payment_events?: number | null;
  real_payment_events?: number | null;
  reconciliations_open?: number | null;
  reconciliations_resolved?: number | null;
  reconciliation_issues?: ReconciliationIssue[] | null;
  webhook_failures?: number | null;
  webhook_failure_samples?: WebhookFailureSample[] | null;
};

export function paymentEventTotal(stats?: PaymentStats | null): number | null {
  const sandbox = stats?.sandbox_payment_events;
  const real = stats?.real_payment_events;
  return sandbox == null && real == null ? null : (sandbox ?? 0) + (real ?? 0);
}

export type TenantPaymentRow = {
  tenant?: { id?: string; name?: string | null; status?: string | null } | null;
  available?: boolean;
  error?: string | null;
  connection?: PaymentConnection | null;
  stats?: PaymentStats | null;
  generated_at?: string | null;
};

export type PaymentOverview = {
  generated_at?: string | null;
  partial?: boolean;
  tenants?: TenantPaymentRow[] | null;
};

export type UnmatchedPaymentRow = {
  id: number;
  source?: string | null;
  transaction_id?: string | null;
  transfer_type?: string | null;
  issue?: string | null;
  transfer_code?: string | null;
  expected_dong?: number | null;
  received_dong?: number | null;
  account_matches_shop?: boolean | null;
  received_account_last4?: string | null;
  status?: string | null;
  created_at?: string | null;
};

export const UNMATCHED_ISSUE_LABEL: Record<string, string> = {
  duplicate: "Giao dịch trùng",
  late: "Thanh toán muộn",
  underpaid: "Thiếu tiền",
  overpaid: "Thừa tiền",
  unmatched_reference: "Sai mã/tài khoản",
  order_not_pending: "Đơn không còn chờ thanh toán",
};

export const UNMATCHED_STATUS_LABEL: Record<string, string> = {
  open: "Đang mở",
  resolved: "Đã xử lý",
  dismissed: "Đã bỏ qua",
};

export const paymentDateTime = (value?: string | null): string => {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleString("vi-VN", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
};

export const connectionState = (row: TenantPaymentRow): "connected" | "disconnected" | "error" => {
  if (row.available === false) return "error";
  return row.connection?.connected ? "connected" : "disconnected";
};
