export type AfterSalesType = "exchange" | "return_refund" | "refund_only";

export type AfterSalesTabId =
  | "all"
  | "pending"
  | "waiting_receive"
  | "processing"
  | "completed"
  | "closed";

export type AfterSalesReplacement = {
  id: number | string;
  sku?: string | null;
  title?: string | null;
  price_dong?: number | string | null;
  options_summary?: Record<string, string> | null;
};

export type AfterSalesRequestItem = {
  id?: number | string | null;
  order_item_id: number | string;
  variant_id?: number | string | null;
  product_name?: string | null;
  variant_title?: string | null;
  sku?: string | null;
  quantity: number;
  line_paid_dong?: number | string | null;
  replacement_variant_id?: number | string | null;
  replacement?: AfterSalesReplacement | null;
  received_quantity?: number | null;
  restock?: boolean | null;
  restocked_quantity?: number | null;
};

export type AfterSalesEvidenceView = {
  id?: number | string | null;
  kind?: string | null;
  type?: string | null;
  mime_type?: string | null;
  size_bytes?: number | null;
  original_name?: string | null;
  url?: string | null;
  thumbnail_url?: string | null;
  name?: string | null;
  created_at?: string | null;
};

export type AfterSalesHistoryEntry = {
  id?: number | string | null;
  event_type?: string | null;
  actor_type?: string | null;
  actor_id?: number | string | null;
  from_status?: string | null;
  to_status?: string | null;
  status?: string | null;
  label?: string | null;
  note?: string | null;
  meta?: Record<string, unknown> | null;
  created_at?: string | null;
};

export type AfterSalesBankAccount = {
  bank_name?: string | null;
  account_number?: string | null;
  account_holder?: string | null;
  masked_account_number?: string | null;
};

export type AfterSalesRefundInfo = {
  id: number | string;
  status: "approved" | "confirmed" | "rejected" | "pending" | string;
  amount_dong: number | string;
  is_sandbox?: boolean;
  can_resend_recipient_link?: boolean;
  reference?: string | null;
  proof_note?: string | null;
  confirmed_at?: string | null;
};

export type AfterSalesExchangeOrder = {
  id: number | string;
  exchange_number?: string | null;
  status?: "shipped" | "delivered" | string;
  carrier?: string | null;
  tracking_number?: string | null;
  shipping_address?: Record<string, unknown> | null;
  items?: Array<Record<string, unknown>> | null;
  shipped_at?: string | null;
  delivered_at?: string | null;
};

export type AfterSalesConversion = {
  status?: "pending" | "accepted" | "rejected" | string;
  proposed_amount_dong?: number | string | null;
  note?: string | null;
  proposed_at?: string | null;
  responded_at?: string | null;
};

export type AfterSalesTransferInstructions = {
  bank_name: string;
  account_number: string;
  account_holder: string;
  amount_dong: number | string;
  transfer_content: string;
};

export type AfterSalesRequestRow = {
  id: number | string;
  request_number?: string | null;
  order_id?: number | string | null;
  order_number?: string | null;
  customer_id?: number | string | null;
  customer_name?: string | null;
  customer_email?: string | null;
  customer_phone?: string | null;
  type: AfterSalesType | string;
  status: string;
  reason_code?: string | null;
  reason_note?: string | null;
  amount_mode?: "computed" | "custom" | null;
  requested_amount_dong?: number | string | null;
  approved_amount_dong?: number | string | null;
  selected_paid_total_dong?: number | string | null;
  bank_account?: AfterSalesBankAccount | null;
  items?: AfterSalesRequestItem[] | null;
  evidence?: AfterSalesEvidenceView[] | null;
  shipping_address?: Record<string, unknown> | null;
  return_address?: {
    name?: string | null;
    address?: string | null;
    store_name?: string | null;
  } | null;
  return_carrier?: string | null;
  return_tracking_number?: string | null;
  replacement_carrier?: string | null;
  replacement_tracking_number?: string | null;
  inspection_note?: string | null;
  inspected_at?: string | null;
  decision_note?: string | null;
  decided_at?: string | null;
  rejection_reason?: string | null;
  refund?: AfterSalesRefundInfo | null;
  exchange_order?: AfterSalesExchangeOrder | null;
  conversion?: AfterSalesConversion | null;
  conversion_max_refund_dong?: number | null;
  reconciliation_required?: boolean;
  reconciliation_note?: string | null;
  transfer_instructions?: AfterSalesTransferInstructions | null;
  allowed_actions?: string[] | null;
  history?: AfterSalesHistoryEntry[] | null;
  timeline?: AfterSalesHistoryEntry[] | null;
  created_at?: string | null;
  updated_at?: string | null;
  completed_at?: string | null;
  cancelled_at?: string | null;
};

export type AfterSalesListMeta = {
  status_counts?: Record<string, number>;
  type_counts?: Record<string, number>;
};

export type AfterSalesInspectLineInput = {
  order_item_id: number | string;
  received_quantity: number;
  restock: boolean;
};

export type AfterSalesInspectInput = {
  lines: AfterSalesInspectLineInput[];
  inspection_note?: string;
};

export type AfterSalesRefundConfirmInput = {
  bank_transaction_code: string;
  transfer_receipt_evidence_id: number;
  note?: string;
  confirmed: true;
};

export type AfterSalesRefundFailureInput = {
  outcome: "failed" | "unknown";
  reason: string;
  confirmed: true;
};

export type AfterSalesRefundReconcileFailedInput = {
  outcome: "failed";
  reason: string;
};

export type AfterSalesRefundReconcileSucceededInput = {
  outcome: "succeeded";
  bank_transaction_code: string;
  transfer_receipt_evidence_id: number;
  note?: string;
  confirmed: true;
};

export type AfterSalesReplacementInput = {
  carrier: string;
  tracking_number: string;
};

export type AfterSalesReportSummary = {
  refund_total_dong: number;
  sandbox_refund_total_dong: number;
  refund_count: number;
  exchange_quantity: number;
  exchange_count: number;
  return_quantity: number;
  return_count: number;
};

export type AfterSalesReport = {
  filters: { from: string | null; to: string | null };
  summary: AfterSalesReportSummary;
};
