import { useAdminAccess } from "@/components/admin/AdminAccessProvider";

export type AdminAccessLike = ReturnType<typeof useAdminAccess>;

export function useOptionalAdminAccess(): AdminAccessLike | null {
  try {
    return useAdminAccess();
  } catch {
    return null;
  }
}

export type ApiValidationErrors = Record<string, string[] | string> | undefined;

export type ApiErrorPayload = {
  message?: string;
  errors?: ApiValidationErrors;
};

export const getApiErrorPayload = (error: unknown): ApiErrorPayload | undefined => {
  const response = (
    error as { response?: { data?: ApiErrorPayload } } | null | undefined
  )?.response;
  const data = response?.data;
  return data && typeof data === "object" ? data : undefined;
};

export const getFieldError = (error: unknown, field: string): string | undefined => {
  const errors = getApiErrorPayload(error)?.errors;
  if (!errors) return undefined;
  const value = errors[field];
  const first = Array.isArray(value) ? value[0] : value;
  return typeof first === "string" && first ? first : undefined;
};

export const getApiErrorMessage = (error: unknown, fallback: string): string => {
  const data = getApiErrorPayload(error);
  if (typeof data?.message === "string" && data.message) return data.message;
  if (data?.errors) {
    for (const value of Object.values(data.errors)) {
      const first = Array.isArray(value) ? value[0] : value;
      if (typeof first === "string" && first) return first;
    }
  }
  return fallback;
};

export type OrderInvoice = {
  id: number;
  order_id?: number;
  invoice_number?: string;
  total_amount?: number | string;
  vat_amount?: number | string | null;
  status?: string | null;
  kind?: string | null;
  sandbox?: boolean;
  paid_amount?: number;
  outstanding_amount?: number;
  issued_at?: string | null;
  voided_at?: string | null;
  void_reason?: string | null;
  created_at?: string | null;
};

export type InvoiceOrderLike = {
  id: number;
  order_number?: string;
  status?: string;
  invoice?: OrderInvoice | null;
  invoices?: OrderInvoice[] | null;
};

export const pickOrderInvoice = (order: InvoiceOrderLike): OrderInvoice | null => {
  if (order.invoice && typeof order.invoice.id === "number") return order.invoice;
  if (Array.isArray(order.invoices) && order.invoices.length > 0) {
    const found = order.invoices.find((item) => item && typeof item.id === "number");
    if (found) return found;
  }
  return null;
};

export const invoiceStatusLabel = (status: string | null | undefined): string => {
  const normalized = String(status ?? "").toLowerCase();
  if (["void", "voided", "cancelled", "canceled"].includes(normalized)) return "Đã hủy";
  return "Đã xuất";
};

export const isInvoiceVoided = (status: string | null | undefined): boolean =>
  ["void", "voided", "cancelled", "canceled"].includes(String(status ?? "").toLowerCase());

export type OrderRefundRow = {
  id?: number;
  order_id?: number;
  order_number?: string;
  amount?: number | string;
  amount_dong?: number;
  reason?: string;
  status?: string;
  return_id?: number | null;
  after_sale_request_id?: number | null;
  is_cancellation_refund?: boolean;
  recipient_required?: boolean;
  recipient_submitted?: boolean;
  can_resend_recipient_link?: boolean;
  reference?: string | null;
  proof_note?: string | null;
  rejection_reason?: string | null;
  is_sandbox?: boolean;
  created_at?: string | null;
  updated_at?: string | null;
};

export const refundRecipientMissing = (
  row: Pick<OrderRefundRow, "recipient_required" | "recipient_submitted">,
): boolean => row.recipient_required === true && row.recipient_submitted !== true;

export const isAfterSaleLinkedRefund = (
  row: Pick<OrderRefundRow, "after_sale_request_id">,
): boolean => {
  const value = row.after_sale_request_id;
  if (value === null || value === undefined) return false;
  const numeric = Number(value);
  return Number.isFinite(numeric) && numeric > 0;
};

export const afterSaleOrderHref = (
  orderId?: number | string | null,
): string => {
  const numeric = Number(orderId);
  return Number.isFinite(numeric) && numeric > 0
    ? `/admin/after-sales?order_id=${numeric}`
    : "/admin/after-sales";
};

export const refundAmountDong = (row: OrderRefundRow): number => {
  if (typeof row.amount_dong === "number") return row.amount_dong;
  return Number(row.amount ?? 0);
};

export const REFUND_STATUS_LABELS: Record<string, string> = {
  pending: "Chờ duyệt",
  requested: "Chờ duyệt",
  approved: "Đã duyệt",
  rejected: "Đã từ chối",
  confirmed: "Đã hoàn tiền",
  refunded: "Đã hoàn tiền",
  completed: "Đã hoàn tiền",
};

export const refundStatusLabel = (status: string | undefined): string =>
  REFUND_STATUS_LABELS[String(status ?? "").toLowerCase()] ?? (status || "—");

export type RefundOrderLike = {
  id: number;
  order_number?: string;
  financial_status?: string;
  grand_total?: number | string;
  returns?: Array<{ id: number; reason?: string; status?: string }>;
  refunds?: OrderRefundRow[] | null;
};
