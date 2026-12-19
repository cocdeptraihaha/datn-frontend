"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import AuditLogsList, { AuditLogsFallback } from "@/features/superadmin/audit-logs/AuditLogsList";

function AuditLogsSearchParams() {
  const searchParams = useSearchParams();
  return (
    <AuditLogsList
      initialTargetId={searchParams.get("target_id")?.trim() || ""}
      initialTargetType={searchParams.get("target_type")?.trim() || ""}
    />
  );
}

export default function SuperAdminAuditLogsPage() {
  return (
    <Suspense fallback={<AuditLogsFallback />}>
      <AuditLogsSearchParams />
    </Suspense>
  );
}
