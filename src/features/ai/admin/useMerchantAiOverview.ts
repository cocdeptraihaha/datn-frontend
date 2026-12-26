"use client";

import { useAdminTenantReadQuery } from "@/features/admin/queries";
import { parseAiOverview } from "../contract";

export function useMerchantAiOverview(tenantId: string, sessionKey: string, enabled: boolean) {
  return useAdminTenantReadQuery({
    resource: "ai/overview",
    tenantId,
    memberScope: sessionKey,
    parse: parseAiOverview,
    enabled,
  }, {
    // Snapshot on first open. Refresh only when the merchant requests it.
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    retryOnMount: false,
    refetchOnMount: false,
  });
}
