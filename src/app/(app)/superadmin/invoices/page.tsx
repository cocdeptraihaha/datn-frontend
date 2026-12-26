"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import InvoiceList, { InvoicesFallback } from "@/features/superadmin/invoices/InvoiceList";

function InvoicesByTenant() {
  const searchParams = useSearchParams();
  const tenantId = searchParams.get("tenant_id")?.trim() || null;
  const invoiceId = searchParams.get("invoice_id")?.trim() || searchParams.get("platform_invoice_id")?.trim() || null;
  const transactionId = searchParams.get("transaction_id")?.trim() || null;
  const reconciliationId = searchParams.get("reconciliation_id")?.trim() || null;
  return (
    <InvoiceList
      key={JSON.stringify([tenantId, invoiceId, transactionId, reconciliationId])}
      tenantId={tenantId}
      invoiceId={invoiceId}
      initialTransactionId={transactionId}
      initialReconciliationId={reconciliationId}
    />
  );
}

export default function PlatformInvoicesPage() {
  return (
    <Suspense fallback={<InvoicesFallback />}>
      <InvoicesByTenant />
    </Suspense>
  );
}
