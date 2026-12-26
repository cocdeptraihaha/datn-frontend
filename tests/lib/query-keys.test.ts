import { describe, expect, it } from "vitest";
import { cartSessionKey, queryKeys } from "@/lib/query-keys";

describe("queryKeys", () => {
  it("keeps the stable admin list key per resource and param set", () => {
    expect(queryKeys.adminList("products")).toEqual(["admin", "products", {}]);
    expect(queryKeys.adminList("products", { page: 2 })).toEqual([
      "admin",
      "products",
      { page: 2 },
    ]);
    expect(queryKeys.adminList("site-pages")).toEqual(["admin", "site-pages", {}]);
  });

  it("preserves resource invalidation prefix while isolating tenant, filters and member scope", () => {
    const a = queryKeys.adminTenantRead("inventory/movements", "shop-a", { page: 2 });
    expect(a).toEqual(["admin", "inventory/movements", "shop-a", "", { page: 2 }]);
    expect(a.slice(0, 2)).toEqual(["admin", "inventory/movements"]);
    expect(a).not.toEqual(queryKeys.adminTenantRead("inventory/movements", "shop-b", { page: 2 }));
    expect(a).not.toEqual(queryKeys.adminTenantRead("inventory/movements", "shop-a", { page: 3 }));
    expect(queryKeys.adminTenantRead("ai/overview", "shop-a", undefined, "a"))
      .not.toEqual(queryKeys.adminTenantRead("ai/overview", "shop-a", undefined, "b"));
  });

  it("keeps product, order and cart keys unchanged", () => {
    expect(queryKeys.product(5)).toEqual(["products", "5"]);
    expect(queryKeys.products({ page: 1 })).toEqual(["products", { page: 1 }]);
    expect(queryKeys.order("ORD-1")).toEqual(["orders", "ORD-1"]);
    expect(queryKeys.cart).toEqual(["cart"]);
    expect(cartSessionKey("buynow_x")).toEqual(["cart", "session", "buynow_x"]);
  });

  it("keeps the superadmin and customer keys scoped", () => {
    expect(queryKeys.superadminList("tenants", { page: 1 })).toEqual([
      "superadmin",
      "tenants",
      { page: 1 },
    ]);
    expect(queryKeys.customerOrders).toEqual(["customer", "orders"]);
    expect(queryKeys.accessContext).toEqual(["admin", "access-context"]);
    expect(queryKeys.authMe).toEqual(["auth", "me"]);
  });

  it("scopes admin AI settings by tenant and opaque member scope", () => {
    expect(queryKeys.adminAiSettings("shop-a", "owner:abc:def")).toEqual([
      "admin",
      "ai",
      "settings",
      "shop-a",
      "owner:abc:def",
    ]);
    expect(queryKeys.aiStorefrontStatus("bep-nha@bep-nha.localhost")).toEqual([
      "ai",
      "storefront",
      "status",
      "bep-nha@bep-nha.localhost",
    ]);
  });

  it("keeps address keys keyed by province code", () => {
    expect(queryKeys.provinces).toEqual(["provinces"]);
    expect(queryKeys.wards(79)).toEqual(["provinces", 79, "wards"]);
  });
});
