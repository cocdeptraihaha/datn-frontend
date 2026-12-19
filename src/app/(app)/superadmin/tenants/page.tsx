"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import TenantsList, { TenantsFallback } from "@/features/superadmin/tenants/TenantsList";

function TenantsSearchParams() {
  const searchParams = useSearchParams();
  return (
    <TenantsList
      initialStatus={searchParams.get("status")?.trim() || ""}
      initialSubscription={searchParams.get("subscription")?.trim() || ""}
    />
  );
}

export default function SuperAdminTenantsPage() {
  return (
    <Suspense fallback={<TenantsFallback />}>
      <TenantsSearchParams />
    </Suspense>
  );
}
