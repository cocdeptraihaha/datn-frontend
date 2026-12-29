export interface TenantItem {
  id: string;
  store_name?: string | null;
  data?: { store_name?: string | null } | null;
  status: "active" | "suspended" | string;
  created_at: string;
  updated_at?: string | null;
  domains?: Array<{ id: number; domain: string }> | null;
  users?: Array<{ id: number; name: string; email: string; pivot?: { role?: string | null } | null }> | null;
  active_subscription?: {
    id: number;
    plan_id: number;
    status: string;
    starts_at: string;
    ends_at: string;
    plan?: { id: number; name: string; price: number };
  } | null;
}

export interface PlanItem {
  id: number;
  name: string;
  price: number;
  is_active?: boolean;
}

export const tenantLabel = (tenant: TenantItem) =>
  tenant.store_name?.trim() || tenant.data?.store_name?.trim() || tenant.domains?.[0]?.domain?.trim() || tenant.id;

export const ownerOf = (tenant: TenantItem) =>
  tenant.users?.find((user) => (user.pivot?.role ?? "owner") === "owner") ?? tenant.users?.[0] ?? null;
