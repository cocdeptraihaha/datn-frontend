export type InvoiceRow = {
  id: number;
  invoice_number: string;
  amount: string;
  refunded_amount?: string | number | null;
  discount_amount?: string | number | null;
  status: string;
  environment?: string | null;
  is_sandbox?: boolean | null;
  billing_start: string | null;
  billing_end: string | null;
  paid_at: string | null;
  created_at: string | null;
  tenant: { id: string; name: string } | null;
  plan: { id: number; name: string } | null;
};

export type ReconcilePayload = {
  invoice?: { invoice_number?: string | null; status?: string | null; amount?: string; refunded_amount?: string };
  totals?: { payments?: string; refunds?: string; net?: string };
  status?: string | null;
  transactions?: Array<{
    id: number;
    platform_invoice_id?: number | null;
    tenant_id?: string | null;
    type?: string | null;
    status?: string | null;
    amount?: string;
    gateway?: string | null;
    environment?: string | null;
    external_id?: string | null;
    created_at?: string | null;
  }>;
  reconciliation_cases?: Array<{
    id?: number | string;
    platform_invoice_id?: number | null;
    tenant_id?: string | null;
    issue?: string | null;
    status?: string | null;
    provider?: string | null;
    expected_amount?: string | number | null;
    received_amount?: string | number | null;
    created_at?: string | null;
    resolved_at?: string | null;
  }>;
};

export type PaymentInstructionPayload = {
  environment?: string | null;
  amount?: string | null;
  currency?: string | null;
  reference?: string | null;
  expires_at?: string | null;
  qr_url?: string | null;
  transfer_content?: string | null;
  note?: string | null;
  bank?: {
    bank_bin?: string | null;
    bank_name?: string | null;
    account_number?: string | null;
    account_holder?: string | null;
  } | null;
};

export type InvoiceListRow = {
  id: string;
  store_name?: string | null;
  data?: { store_name?: string | null } | null;
};

export type InvoicePlanOption = {
  id: number;
  name: string;
  price?: string | number;
};
