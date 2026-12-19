"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import InvoiceList, { InvoicesFallback } from "@/features/superadmin/invoices/InvoiceList";

function InvoicesByTenant() {
  const searchParams = useSearchParams();
  const tenantId = searchParams.get("tenant_id")?.trim() || null;
  return <InvoiceList key={tenantId ?? ""} tenantId={tenantId} />;
}

export default function PlatformInvoicesPage() {
  return (
    <Suspense fallback={<InvoicesFallback />}>
      <InvoicesByTenant />
    </Suspense>
  );
}
