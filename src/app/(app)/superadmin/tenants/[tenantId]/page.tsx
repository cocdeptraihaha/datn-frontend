"use client";

import TenantDetailView from "@/features/superadmin/tenants/detail/TenantDetailView";

export default function SuperAdminTenantDetailPage({
  params,
}: {
  params: Promise<{ tenantId: string }>;
}) {
  return <TenantDetailView params={params} />;
}
