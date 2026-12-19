import type { ReconciliationStatus } from "./types";

export const ISSUE_LABEL: Record<string, string> = {
  duplicate: "Giao dịch trùng",
  late: "Thanh toán muộn",
  underpaid: "Thiếu tiền",
  overpaid: "Thừa tiền",
  unmatched_reference: "Sai mã/tài khoản",
  order_not_pending: "Đơn không còn chờ thanh toán",
};

export const SOURCE_LABEL: Record<string, string> = {
  bank_hub_ipn: "SePay Bank Hub (sandbox)",
  vnpay: "VNPAY",
};

export const STATUS_FILTER_OPTIONS: Array<{
  value: ReconciliationStatus;
  label: string;
}> = [
  { value: "open", label: "Đang mở" },
  { value: "resolved", label: "Đã xử lý" },
  { value: "dismissed", label: "Đã bỏ qua" },
];

export const STATUS_LABEL: Record<string, string> = {
  open: "Đang mở",
  resolved: "Đã xử lý",
  dismissed: "Đã bỏ qua",
};

export const issueTone = (issue: string) =>
  issue === "overpaid" || issue === "duplicate"
    ? "bg-[var(--app-warning-bg)] text-[var(--app-warning)]"
    : "bg-[var(--app-danger-bg)] text-[var(--app-danger)]";

export const reconciliationSelectClass =
  "w-full rounded-lg border border-[var(--app-border)] bg-[var(--app-card)] px-3 py-2 text-sm text-[var(--app-card-foreground)]";

export function buildReconciliationParams(
  statusFilter: ReconciliationStatus,
  orderIdFilter: string,
  page: number,
) {
  const params: Record<string, string | number> = { page };
  if (statusFilter) params.status = statusFilter;
  const trimmedOrderId = orderIdFilter.trim();
  if (/^\d+$/.test(trimmedOrderId) && Number(trimmedOrderId) > 0) {
    params.order_id = Number(trimmedOrderId);
  }
  return params;
}
