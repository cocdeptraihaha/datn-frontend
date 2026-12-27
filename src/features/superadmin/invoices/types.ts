export type InvoiceRow = {
  id: number;
  invoice_number: string;
  amount: string;
  refunded_amount?: string | number | null;
  discount_amount?: string | number | null;
  status: string;
  expires_at?: string | null;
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
  invoice?: {
    id?: number;
    invoice_number?: string | null;
    status?: string | null;
    amount?: string;
    refunded_amount?: string;
    environment?: string | null;
  };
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
