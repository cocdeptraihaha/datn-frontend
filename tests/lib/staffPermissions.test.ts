import { describe, expect, it } from "vitest";
import {
  ALL_STAFF_PERMISSIONS,
  STAFF_PERMISSION_GROUPS,
  groupLabelsFor,
  groupsForPermissions,
} from "@/lib/staffPermissions";

describe("staff permission catalog", () => {
  it("keeps group keys unique and describes every group", () => {
    const keys = STAFF_PERMISSION_GROUPS.map((group) => group.key);
    expect(new Set(keys).size).toBe(keys.length);

    for (const group of STAFF_PERMISSION_GROUPS) {
      expect(group.label.length).toBeGreaterThan(0);
      expect(group.actions.length).toBeGreaterThan(0);
      expect(group.permissions.length).toBeGreaterThan(0);
    }
  });

  it("covers the staff allowlist exactly once", () => {
    expect(new Set(ALL_STAFF_PERMISSIONS).size).toBe(ALL_STAFF_PERMISSIONS.length);
    expect(ALL_STAFF_PERMISSIONS).toHaveLength(17);
    expect(ALL_STAFF_PERMISSIONS).toEqual(
      expect.arrayContaining([
        "orders.view",
        "orders.update_status",
        "fulfillments.view",
        "fulfillments.update_status",
        "products.view",
        "products.create",
        "products.update",
        "categories.view",
        "attributes.view",
        "media.view",
        "media.upload",
        "inventory.view",
        "inventory.adjust",
        "locations.view",
        "customers.view",
        "reviews.view",
        "site_pages.manage",
      ]),
    );
  });

  it("maps explicit permissions back to group keys and labels", () => {
    expect(groupsForPermissions(["orders.view", "media.upload", "site_pages.manage"])).toEqual([
      "orders",
      "catalog",
      "design",
    ]);
    expect(groupLabelsFor(["customers.view"])).toEqual([
      "Khách hàng & đánh giá (chỉ xem)",
    ]);
  });

  it("treats null and empty permission sets as no groups", () => {
    expect(groupsForPermissions(null)).toEqual([]);
    expect(groupsForPermissions([])).toEqual([]);
    expect(groupLabelsFor(undefined)).toEqual([]);
  });
});
