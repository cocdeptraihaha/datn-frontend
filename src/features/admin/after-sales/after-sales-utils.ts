import { formatMoney } from "@/lib/format";
import type {
  AfterSalesRequestItem,
  AfterSalesRequestRow,
  AfterSalesTabId,
} from "./types";

export const AFTER_SALES_TYPE_LABELS: Record<string, string> = {
  exchange: "Đổi hàng",
  return_refund: "Trả hàng và hoàn tiền",
  refund_only: "Hoàn tiền không cần trả hàng",
};

export const AFTER_SALES_TYPE_SHORT_LABELS: Record<string, string> = {
  exchange: "Đổi hàng",
  return_refund: "Trả hàng",
  refund_only: "Hoàn tiền",
};

export const AFTER_SALES_STATUS_LABELS: Record<string, string> = {
  pending: "Chờ duyệt",
  waiting_customer_ship: "Chờ khách gửi hàng",
  shipping_back: "Đang trả hàng",
  waiting_inspection: "Chờ kiểm hàng",
  waiting_refund: "Chờ hoàn tiền",
  transferring: "Đang chuyển tiền",
  waiting_replacement_ship: "Chờ gửi hàng thay thế",
  replacement_shipping: "Đang giao hàng thay thế",
  completed: "Hoàn tất",
  rejected: "Đã từ chối",
  cancelled: "Đã hủy",
};

export const AFTER_SALES_STATUS_TONES: Record<string, string> = {
  pending:
    "border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] text-[var(--app-warning)]",
  waiting_customer_ship:
    "border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] text-[var(--app-warning)]",
  shipping_back:
    "border-[var(--app-info-border)] bg-[var(--app-info-bg)] text-[var(--app-info)]",
  waiting_inspection:
    "border-[var(--app-info-border)] bg-[var(--app-info-bg)] text-[var(--app-info)]",
  waiting_refund:
    "border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] text-[var(--app-warning)]",
  transferring:
    "border-[var(--app-info-border)] bg-[var(--app-info-bg)] text-[var(--app-info)]",
  waiting_replacement_ship:
    "border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] text-[var(--app-warning)]",
  replacement_shipping:
    "border-[var(--app-info-border)] bg-[var(--app-info-bg)] text-[var(--app-info)]",
  completed:
    "border-[var(--app-success-border)] bg-[var(--app-success-bg)] text-[var(--app-success)]",
  rejected:
    "border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] text-[var(--app-danger)]",
  cancelled:
    "border-[var(--app-border)] bg-[var(--app-muted)] text-[var(--app-muted-foreground)]",
};

export const AFTER_SALES_REASON_LABELS: Record<string, Record<string, string>> =
  {
    exchange: {
      size_mismatch: "Không vừa kích thước",
      wrong_item: "Giao sai sản phẩm",
      defective: "Sản phẩm bị lỗi",
      other: "Lý do khác",
    },
    return_refund: {
      defective: "Sản phẩm bị lỗi",
      wrong_item: "Giao sai sản phẩm",
      not_as_described: "Không đúng mô tả",
      other: "Lý do khác",
    },
    refund_only: {
      missing_item: "Giao thiếu hàng",
      defective: "Sản phẩm bị lỗi",
      not_as_described: "Không đúng mô tả",
      other: "Lý do khác",
    },
  };

export const AFTER_SALES_EVENT_LABELS: Record<string, string> = {
  created: "Tạo yêu cầu",
  approved: "Đã chấp nhận yêu cầu",
  rejected: "Đã từ chối yêu cầu",
  cancelled: "Khách đã hủy yêu cầu",
  bank_account_updated: "Khách cập nhật tài khoản nhận tiền",
  return_shipment_updated: "Khách cập nhật vận đơn trả hàng",
  goods_received: "Đã nhận hàng trả về",
  inspection_completed: "Kiểm hàng hoàn tất",
  waiting_refund: "Chờ chủ shop hoàn tiền",
  replacement_shipped: "Đã gửi hàng thay thế",
  replacement_delivered: "Đã giao hàng thay thế",
  refund_started: "Bắt đầu hoàn tiền",
  refund_confirmed: "Đã xác nhận hoàn tiền",
  refund_failed: "Ghi nhận chuyển khoản thất bại",
  refund_reconciliation_required: "Cần đối soát hoàn tiền",
  refund_reconciled_failed: "Đối soát: chưa chuyển thành công",
  conversion_proposed: "Đề nghị chuyển sang trả hàng và hoàn tiền",
  conversion_accepted: "Khách đồng ý chuyển hình thức",
  conversion_rejected: "Khách từ chối chuyển hình thức",
  refund_amount_adjusted: "Điều chỉnh số tiền hoàn",
  completed: "Hoàn tất yêu cầu",
};

export const normalizeAfterSalesStatus = (value: unknown): string =>
  String(value ?? "").trim().toLowerCase();

export const afterSalesStatusLabel = (value: unknown): string => {
  const key = normalizeAfterSalesStatus(value);
  return (
    AFTER_SALES_STATUS_LABELS[key] ??
    (value ? String(value) : "Đang xử lý")
  );
};

export const afterSalesStatusTone = (value: unknown): string =>
  AFTER_SALES_STATUS_TONES[normalizeAfterSalesStatus(value)] ??
  "border-[var(--app-border)] bg-[var(--app-muted)] text-[var(--app-muted-foreground)]";

export const afterSalesTypeLabel = (value: unknown): string =>
  AFTER_SALES_TYPE_LABELS[String(value ?? "").toLowerCase()] ??
  String(value ?? "—");

export const afterSalesTypeShortLabel = (value: unknown): string =>
  AFTER_SALES_TYPE_SHORT_LABELS[String(value ?? "").toLowerCase()] ??
  String(value ?? "—");

export const requestCode = (request: AfterSalesRequestRow): string => {
  if (request.request_number) return String(request.request_number);
  const id = String(request.id ?? "");
  return id ? `YC-${id.padStart(5, "0")}` : "YC";
};

export const refundType = (type: unknown): boolean =>
  ["return_refund", "refund_only"].includes(String(type ?? "").toLowerCase());

export const isReturnRefundType = (type: unknown): boolean =>
  String(type ?? "").toLowerCase() === "return_refund";

export const isRefundOnlyType = (type: unknown): boolean =>
  String(type ?? "").toLowerCase() === "refund_only";

export const isExchangeType = (type: unknown): boolean =>
  String(type ?? "").toLowerCase() === "exchange";

export const reasonLabel = (request: AfterSalesRequestRow): string => {
  const type = String(request.type ?? "").toLowerCase();
  const code = String(request.reason_code ?? "");
  const label = AFTER_SALES_REASON_LABELS[type]?.[code] ?? code;
  if (code === "other" && request.reason_note) return request.reason_note;
  if (label && label !== code) return label;
  return request.reason_note || code || "—";
};

export const AFTER_SALES_TABS: Array<{
  id: AfterSalesTabId;
  label: string;
}> = [
  { id: "all", label: "Tất cả" },
  { id: "pending", label: "Chờ duyệt" },
  { id: "waiting_receive", label: "Chờ nhận hàng" },
  { id: "processing", label: "Chờ xử lý" },
  { id: "completed", label: "Hoàn tất" },
  { id: "closed", label: "Đã đóng" },
];

export const itemDisplayLabel = (item: {
  product_name?: string | null;
  variant_title?: string | null;
  order_item_id?: number | string;
}): string => {
  const name = item.product_name || `Sản phẩm #${item.order_item_id ?? ""}`;
  return item.variant_title ? `${name} (${item.variant_title})` : name;
};

export const replacementLabel = (item: AfterSalesRequestItem): string => {
  if (!item.replacement) return "—";
  const title = item.replacement.title || item.replacement.sku;
  if (title) return String(title);
  if (item.replacement.id != null) return `#${item.replacement.id}`;
  return "—";
};

export const itemLineValue = (item: AfterSalesRequestItem): number => {
  const direct = Number(item.line_paid_dong ?? 0);
  return Number.isFinite(direct) && direct > 0 ? direct : 0;
};

export const describeItems = (
  items: AfterSalesRequestItem[] | null | undefined,
): string | null => {
  if (!Array.isArray(items) || items.length === 0) return null;
  return items
    .map((line) => `${itemDisplayLabel(line)} × ${line.quantity}`)
    .join(", ");
};

export const transferContent = (request: AfterSalesRequestRow): string => {
  if (request.transfer_instructions?.transfer_content) {
    return String(request.transfer_instructions.transfer_content);
  }
  const code = requestCode(request).replace(/[^A-Za-z0-9]/g, "").toUpperCase();
  return `HOANTIEN ${code}`;
};

export const approvedAmountDong = (request: AfterSalesRequestRow): number => {
  const candidates = [
    request.approved_amount_dong,
    request.transfer_instructions?.amount_dong,
    request.refund?.amount_dong,
    request.requested_amount_dong,
  ];
  for (const candidate of candidates) {
    const value = Number(candidate ?? 0);
    if (Number.isFinite(value) && value > 0) return value;
  }
  return 0;
};

export const requestedAmountDong = (request: AfterSalesRequestRow): number => {
  const value = Number(request.requested_amount_dong ?? 0);
  if (Number.isFinite(value) && value > 0) return value;
  return approvedAmountDong(request);
};

export const maskAccountNumber = (
  bank: AfterSalesRequestRow["bank_account"],
  fallback?: string | number | null,
): string => {
  if (bank?.masked_account_number) return bank.masked_account_number;
  const raw = String(bank?.account_number ?? fallback ?? "");
  if (!raw) return "—";
  if (/[*•]/.test(raw)) return raw;
  if (raw.length <= 4) return raw;
  return `${"*".repeat(Math.max(0, raw.length - 4))}${raw.slice(-4)}`;
};

export const fullAccountNumber = (request: AfterSalesRequestRow): string =>
  request.transfer_instructions?.account_number ||
  request.bank_account?.account_number ||
  request.bank_account?.masked_account_number ||
  "—";

export const bankName = (request: AfterSalesRequestRow): string =>
  request.transfer_instructions?.bank_name ||
  request.bank_account?.bank_name ||
  "—";

export const accountHolder = (request: AfterSalesRequestRow): string =>
  request.transfer_instructions?.account_holder ||
  request.bank_account?.account_holder ||
  "—";

export const requestSummaryValue = (request: AfterSalesRequestRow): string => {
  if (!refundType(request.type)) return "—";
  const amount = approvedAmountDong(request) || requestedAmountDong(request);
  return amount > 0 ? formatMoney(amount) : "—";
};

export const hasAllowedAction = (
  request: AfterSalesRequestRow,
  action: string,
): boolean =>
  Array.isArray(request.allowed_actions) &&
  request.allowed_actions.includes(action);

export const statusIs = (
  request: AfterSalesRequestRow,
  ...statuses: string[]
): boolean =>
  statuses.includes(normalizeAfterSalesStatus(request.status));

export type AfterSalesRowAction =
  | "review"
  | "receive"
  | "refund"
  | "replacement"
  | "complete_replacement"
  | "detail";

export const canDecideRequest = (
  request: AfterSalesRequestRow,
  options: { canProcess: boolean; isOwner: boolean },
): boolean => {
  if (!options.canProcess) return false;
  if (refundType(request.type) && !options.isOwner) return false;
  if (hasAllowedAction(request, "accept") || hasAllowedAction(request, "reject")) {
    return true;
  }
  return (
    !Array.isArray(request.allowed_actions) &&
    normalizeAfterSalesStatus(request.status) === "pending"
  );
};

export const primaryActionForRow = (
  request: AfterSalesRequestRow,
  options: { canProcess: boolean; isOwner: boolean },
): { action: AfterSalesRowAction; label: string } => {
  const status = normalizeAfterSalesStatus(request.status);

  if (status === "pending") {
    return canDecideRequest(request, options)
      ? { action: "review", label: "Xem xét" }
      : { action: "detail", label: "Chi tiết" };
  }

  const hasActionList = Array.isArray(request.allowed_actions);

  if (
    (isExchangeType(request.type) || isReturnRefundType(request.type)) &&
    options.canProcess &&
    (status === "shipping_back" || status === "waiting_inspection") &&
    (hasAllowedAction(request, "inspect") ||
      hasAllowedAction(request, "mark_received") ||
      !hasActionList)
  ) {
    return { action: "receive", label: "Nhận hàng" };
  }

  if (refundType(request.type) && options.isOwner) {
    const refundOpen =
      (status === "waiting_refund" &&
        (hasAllowedAction(request, "start_refund") ||
          hasAllowedAction(request, "adjust_refund_amount") ||
          !hasActionList)) ||
      (status === "transferring" &&
        (hasAllowedAction(request, "confirm_refund") ||
          hasAllowedAction(request, "report_refund_failure") ||
          hasAllowedAction(request, "reconcile_refund") ||
          !hasActionList));
    if (refundOpen) return { action: "refund", label: "Hoàn tiền" };
  }

  if (isExchangeType(request.type)) {
    if (
      status === "waiting_replacement_ship" &&
      options.canProcess &&
      (hasAllowedAction(request, "ship_replacement") ||
        hasAllowedAction(request, "propose_conversion") ||
        !hasActionList)
    ) {
      return { action: "replacement", label: "Gửi hàng" };
    }
    if (
      status === "replacement_shipping" &&
      options.canProcess &&
      (hasAllowedAction(request, "confirm_replacement_delivered") ||
        !hasActionList)
    ) {
      return { action: "complete_replacement", label: "Hoàn tất" };
    }
  }

  return { action: "detail", label: "Chi tiết" };
};

export const isTerminalStatus = (status: unknown): boolean =>
  ["completed", "rejected", "cancelled"].includes(
    normalizeAfterSalesStatus(status),
  );

export const evidenceKind = (
  item: { kind?: string | null; type?: string | null },
): string => String(item.kind ?? item.type ?? "image").toLowerCase();
