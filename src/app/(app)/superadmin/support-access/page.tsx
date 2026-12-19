"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import SupportAccessList, {
  SupportAccessFallback,
} from "@/features/superadmin/support-access/SupportAccessList";

function SupportAccessSearchParams() {
  const searchParams = useSearchParams();
  return <SupportAccessList initialTenantId={searchParams.get("tenant_id")?.trim() || ""} />;
}

export default function SuperAdminSupportAccessPage() {
  return (
    <Suspense fallback={<SupportAccessFallback />}>
      <SupportAccessSearchParams />
    </Suspense>
  );
}
