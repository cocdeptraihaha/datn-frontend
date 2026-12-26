import type { MerchantEntitlements } from "@/features/admin/subscription/merchant-entitlements";

export function entitlementFixture(tenantId = "tenant-1", patch: Partial<MerchantEntitlements> = {}): MerchantEntitlements {
  return {
    tenant_id: tenantId, status: "active", active: true,
    plan: { id: 1, name: "Fixture plan", slug: "fixture", interval: "month" }, ends_at: null,
    features: { ai_admin: true, ai_puck: true, ai_storefront: true },
    usage: { products: 2, staff: 1, storage_mb: 1, domains: 0, database_mb: 2 },
    limits: { products: 10, staff: 5, storage_mb: 100, domains: null, database_mb: null },
    remaining: { products: 8, staff: 4, storage_mb: 99, domains: null, database_mb: null },
    exceeded: [], storage_bytes: 1048576, storage_limit_bytes: 104857600, storage_remaining_bytes: 103809024,
    sources: {}, overrides: {}, plan_limits: {},
    ...patch,
  };
}
export const entitlementResponse = (tenantId = "tenant-1", patch: Partial<MerchantEntitlements> = {}) => ({
  data: { data: entitlementFixture(tenantId, patch) },
});
