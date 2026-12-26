"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import api from "@/lib/api";
import { useOptionalAdminAccess } from "@/components/admin/paymentOperations";
import { queryKeys } from "@/lib/query-keys";
import { featureGate, parseMerchantEntitlements, quotaGate, type EntitlementFeature } from "./merchant-entitlements";

export function useMerchantEntitlements(enabled = true) {
  const access = useOptionalAdminAccess();
  const tenantId = access?.tenantId ?? null;
  const ready = enabled && Boolean(tenantId) && !access?.loading && !access?.switchingStoreId;
  const query = useQuery({
    queryKey: queryKeys.merchantEntitlements(tenantId),
    queryFn: async ({ signal }) => {
      if (!tenantId || !ready) throw new Error("Chưa xác định cửa hàng.");
      const result = await api.get("/admin/subscription/entitlements", {
        headers: { "X-Tenant-Id": tenantId },
        signal,
      });
      const data = parseMerchantEntitlements(result.data);
      if (data.tenant_id !== tenantId) throw new Error("Hạn mức không khớp cửa hàng.");
      return data;
    },
    enabled: ready,
    retry: false,
    staleTime: 15_000,
    refetchOnWindowFocus: true,
    placeholderData: () => undefined,
  });
  // A query disabled during a shop switch must not render the previous shop.
  const read = { data: ready ? query.data : undefined, isPending: !!access?.loading || !!access?.switchingStoreId || (ready && query.isPending), isError: !ready && !access?.loading && !access?.switchingStoreId || query.isError };
  const canWrite = access?.canWrite !== false;
  const permitted = (permission: string) => !!access?.can?.(permission);
  return {
    ...read,
    tenantId,
    role: access?.role ?? null,
    refresh: query.refetch,
    isFetching: query.isFetching,
    gate: (resource: "products" | "staff" | "storage_mb", permission: string) => quotaGate(read, resource, permitted(permission), canWrite),
    feature: (feature: EntitlementFeature, permission?: string) => featureGate(read, feature, permission === undefined || permitted(permission), canWrite),
  };
}

export function useRefreshMerchantEntitlements() {
  const client = useQueryClient();
  const access = useOptionalAdminAccess();
  const tenantId = access?.tenantId;
  return () => tenantId ? client.invalidateQueries({ queryKey: queryKeys.merchantEntitlements(tenantId) }) : Promise.resolve();
}
