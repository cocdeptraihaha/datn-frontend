"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import TransactionsList, { TransactionsFallback } from "@/features/superadmin/transactions/TransactionsList";

function TransactionsSearchParams() {
  const searchParams = useSearchParams();
  const tenantId = searchParams.get("tenant_id")?.trim() || "";
  const invoiceId = searchParams.get("platform_invoice_id")?.trim() || searchParams.get("invoice_id")?.trim() || "";
  const transactionId = searchParams.get("transaction_id")?.trim() || "";
  const reconciliationId = searchParams.get("reconciliation_id")?.trim() || "";
  return (
    <TransactionsList
      key={JSON.stringify([tenantId, invoiceId, transactionId, reconciliationId])}
      initialTenantId={tenantId}
      initialInvoiceId={invoiceId}
      initialTransactionId={transactionId}
      initialReconciliationId={reconciliationId}
    />
  );
}

export default function SuperAdminTransactionsPage() {
  return (
    <Suspense fallback={<TransactionsFallback />}>
      <TransactionsSearchParams />
    </Suspense>
  );
}
