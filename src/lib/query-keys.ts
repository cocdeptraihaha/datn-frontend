export type ListParams = Record<string, unknown>;

export const queryKeys = {
  tenantInfo: (host: string) => ["tenant-info", host.toLowerCase()] as const,
  categories: (params?: ListParams) => ["categories", params ?? {}] as const,
  products: (params?: ListParams) => ["products", params ?? {}] as const,
  adminCategories: (params?: ListParams) => ["admin", "categories", params ?? {}] as const,
  adminProducts: (params?: ListParams) => ["admin", "products", params ?? {}] as const,
  adminList: (resource: string, params?: ListParams) => ["admin", resource, params ?? {}] as const,
  // Preserve the resource prefix for useAdminInvalidate; tenant and optional
  // permission/session scope are part of the identity, not just HTTP headers.
  adminTenantRead: (resource: string, tenantId: string | null, params?: ListParams, memberScope?: string) =>
    ["admin", resource, tenantId ?? "", memberScope ?? "", params ?? {}] as const,
  adminDashboard: ["admin", "dashboard"] as const,
  adminAiSettings: (tenantId?: string | null, memberScope?: string | null) =>
    ["admin", "ai", "settings", tenantId ?? "", memberScope ?? ""] as const,
  aiStorefrontStatus: (tenantKey: string) =>
    ["ai", "storefront", "status", tenantKey] as const,
  adminOrderDetail: (identifier: string, tenantId?: string | null) =>
    ["admin", "orders", tenantId ?? "", identifier, "detail"] as const,
  adminCustomerDetail: (identifier: string | number) =>
    ["admin", "customers", String(identifier), "detail"] as const,
  subscriptionPlans: ["subscription", "plans"] as const,
  subscriptionState: ["subscription", "state"] as const,
  merchantEntitlements: (tenantId: string | null) => ["admin", "subscription-entitlements", tenantId ?? ""] as const,
  superadminDashboard: ["superadmin", "dashboard"] as const,
  superadminList: (resource: string, params?: ListParams) =>
    ["superadmin", resource, params ?? {}] as const,
  reviews: (productId: string | number) => ["products", String(productId), "reviews"] as const,
  accessContext: ["admin", "access-context"] as const,
  authMe: ["auth", "me"] as const,
  customerOrders: ["customer", "orders"] as const,
  provinces: ["provinces"] as const,
  wards: (provinceCode: number) => ["provinces", provinceCode, "wards"] as const,
  cart: ["cart"] as const,
  product: (identifier: string | number) => ["products", String(identifier)] as const,
  order: (orderNumber: string) => ["orders", orderNumber] as const,
};

export const cartSessionKey = (cartSession: string) => ["cart", "session", cartSession] as const;
