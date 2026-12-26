function validId(value: unknown): string | null {
  if (typeof value !== "number" && typeof value !== "string") return null;
  const id = String(value);
  return /^[1-9]\d*$/.test(id) && Number.isSafeInteger(Number(id)) ? id : null;
}

// Platform billing IDs are globally unique, but follow links with their
// authoritative tenant too. Do not create a link from an orphaned association.
export function platformInvoiceHref(invoiceId: unknown, tenantId: string | null | undefined): string | null {
  const id = validId(invoiceId);
  if (!id || !tenantId?.trim()) return null;
  return `/superadmin/invoices?${new URLSearchParams({ invoice_id: id, tenant_id: tenantId })}`;
}

export function invoiceTransactionsHref(
  invoiceId: unknown,
  tenantId: string | null | undefined,
  exact?: { transactionId?: unknown; reconciliationId?: unknown },
): string | null {
  const id = validId(invoiceId);
  if (!id || !tenantId?.trim()) return null;
  const params = new URLSearchParams({ platform_invoice_id: id, tenant_id: tenantId });
  const transactionId = exact?.transactionId === undefined ? null : validId(exact.transactionId);
  const reconciliationId = exact?.reconciliationId === undefined ? null : validId(exact.reconciliationId);
  if (exact?.transactionId !== undefined && !transactionId) return null;
  if (exact?.reconciliationId !== undefined && !reconciliationId) return null;
  if (transactionId) params.set("transaction_id", transactionId);
  if (reconciliationId) params.set("reconciliation_id", reconciliationId);
  return `/superadmin/transactions?${params}${reconciliationId ? "#billing-reconciliation" : ""}`;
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
