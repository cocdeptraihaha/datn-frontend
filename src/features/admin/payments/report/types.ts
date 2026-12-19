export type PaymentReportSummary = {
  real_receipt_dong: number;
  cod_remitted_dong: number;
  bank_received_dong: number;
  refunded_dong: number;
  awaiting_cod_dong: number;
  sandbox_received_dong: number;
  sandbox_refunded_dong: number;
  sandbox_excluded_from_real: boolean;
  counts: {
    real_receipt: number;
    refunded: number;
    awaiting_cod: number;
    sandbox_received: number;
    sandbox_refunded: number;
  };
};

export type PaymentReportRow = {
  category: string;
  source: string;
  occurred_at: string | null;
  order_id: number;
  order_number: string;
  payment_method: string;
  financial_status: string;
  amount_dong: number;
  reference: string | null;
  is_sandbox: boolean;
};

export type PaymentReport = {
  filters: {
    from: string | null;
    to: string | null;
    method: string | null;
    status: string | null;
  };
  summary: PaymentReportSummary;
  rows: PaymentReportRow[];
};
