"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import TransactionsList, { TransactionsFallback } from "@/features/superadmin/transactions/TransactionsList";

function TransactionsSearchParams() {
  const searchParams = useSearchParams();
  return (
    <TransactionsList
      initialTenantId={searchParams.get("tenant_id")?.trim() || ""}
      initialInvoiceId={searchParams.get("platform_invoice_id")?.trim() || searchParams.get("invoice_id")?.trim() || ""}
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
