function validId(value: unknown): string | null {
  if (typeof value !== "number" && typeof value !== "string") return null;
  const id = String(value);
  return /^[1-9]\d*$/.test(id) && Number.isSafeInteger(Number(id)) ? id : null;
}

const tenantParam = (tenantId: string | null | undefined): string | null => {
  const value = tenantId?.trim();
  return value ? value : null;
};

// Platform billing IDs are globally unique, but follow links with their
// authoritative tenant too. Do not create a link from an orphaned association.
export function platformInvoiceHref(invoiceId: unknown, tenantId: string | null | undefined): string | null {
  const id = validId(invoiceId);
  const tenant = tenantParam(tenantId);
  if (!id || !tenant) return null;
  return `/superadmin/invoices?${new URLSearchParams({ invoice_id: id, tenant_id: tenant })}`;
}

export function invoiceTransactionsHref(
  invoiceId: unknown,
  tenantId: string | null | undefined,
  exact?: { transactionId?: unknown; reconciliationId?: unknown },
): string | null {
  const id = validId(invoiceId);
  const tenant = tenantParam(tenantId);
  if (!id || !tenant) return null;
  const transactionId = exact?.transactionId === undefined ? null : validId(exact.transactionId);
  const reconciliationId = exact?.reconciliationId === undefined ? null : validId(exact.reconciliationId);
  if (exact?.transactionId !== undefined && !transactionId) return null;
  if (exact?.reconciliationId !== undefined && !reconciliationId) return null;
  const params = new URLSearchParams({ invoice_id: id, tenant_id: tenant });
  if (transactionId) params.set("transaction_id", transactionId);
  if (reconciliationId) params.set("reconciliation_id", reconciliationId);
  return `/superadmin/invoices?${params}`;
}

type LegacySearchParams = Record<string, string | string[] | undefined>;

const readParam = (params: LegacySearchParams | URLSearchParams, key: string): string => {
  if (params instanceof URLSearchParams) return params.get(key)?.trim() ?? "";
  const value = params[key];
  if (Array.isArray(value)) return value[0]?.trim() ?? "";
  return value?.trim() ?? "";
};

/** Map legacy transaction-list URLs to the invoice page with exact context. */
export function legacyTransactionsHref(params: LegacySearchParams | URLSearchParams): string {
  const tenantId = readParam(params, "tenant_id");
  const invoiceId = validId(readParam(params, "platform_invoice_id") || readParam(params, "invoice_id"));
  const transactionId = validId(readParam(params, "transaction_id"));
  const reconciliationId = validId(readParam(params, "reconciliation_id"));
  const search = new URLSearchParams();
  if (tenantId) search.set("tenant_id", tenantId);
  if (invoiceId) search.set("invoice_id", invoiceId);
  if (transactionId) search.set("transaction_id", transactionId);
  if (reconciliationId) search.set("reconciliation_id", reconciliationId);
  return `/superadmin/invoices${search.toString() ? `?${search}` : ""}`;
}

/** Remove one exact filter without losing the other deliberate filters. */
export function billingListHref(
  page: "invoices" | "transactions",
  filters: Record<string, string | null | undefined>,
  hash = "",
): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value?.trim()) params.set(key, value.trim());
  }
  const query = params.toString();
  return `/superadmin/${page}${query ? `?${query}` : ""}${hash}`;
}
