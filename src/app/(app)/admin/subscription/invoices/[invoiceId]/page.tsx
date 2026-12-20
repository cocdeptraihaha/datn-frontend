"use client";

import { useParams } from "next/navigation";
import SubscriptionInvoicePaymentPage from "@/features/admin/subscription/SubscriptionInvoicePaymentPage";

export default function AdminSubscriptionInvoicePage() {
  const params = useParams();
  const rawInvoiceId = params.invoiceId;
  const invoiceId = Array.isArray(rawInvoiceId)
    ? rawInvoiceId[0] ?? ""
    : rawInvoiceId ?? "";

  return <SubscriptionInvoicePaymentPage invoiceId={invoiceId} />;
}
