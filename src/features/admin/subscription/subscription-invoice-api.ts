import api from "@/lib/api";
import { unwrapData } from "@/lib/apiEnvelope";
import type { MerchantInvoice } from "@/components/admin/MerchantBillingCards";

export const SUBSCRIPTION_INVOICE_POLL_INTERVAL_MS = 4_000;
export const SUBSCRIPTION_INVOICE_MAX_POLL_ATTEMPTS = 15;

export const subscriptionInvoicePath = (
  invoiceId: string | number,
  suffix = "",
): string => {
  const encoded = encodeURIComponent(String(invoiceId));
  return `/subscription/invoices/${encoded}${suffix ? `/${suffix}` : ""}`;
};

export const subscriptionInvoiceTenantHeaders = (tenantId: string) => ({
  "X-Tenant-Id": tenantId,
});

export const fetchSubscriptionInvoice = async (
  invoiceId: string | number,
  tenantId: string,
): Promise<MerchantInvoice | null> =>
  unwrapData<MerchantInvoice | null>(
    (
      await api.get(subscriptionInvoicePath(invoiceId), {
        headers: subscriptionInvoiceTenantHeaders(tenantId),
      })
    ).data,
  ) ?? null;

export const simulateSubscriptionInvoicePayment = async (
  invoiceId: string | number,
  tenantId: string,
) =>
  api.post(
    subscriptionInvoicePath(invoiceId, "simulate"),
    undefined,
    { headers: subscriptionInvoiceTenantHeaders(tenantId) },
  );

export const fetchSubscriptionInvoicePdf = async (
  invoiceId: string | number,
  tenantId: string,
) =>
  api.get(subscriptionInvoicePath(invoiceId, "pdf"), {
    responseType: "blob",
    headers: subscriptionInvoiceTenantHeaders(tenantId),
  });
