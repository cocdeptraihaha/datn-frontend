import { describe, expect, it } from "vitest";
import {
  PERMISSIONS,
  READ_ONLY_PERMISSIONS,
  describePermission,
  hasPermission,
  normalizePermissions,
  permissionMatches,
  superadminEndpoint,
} from "@/lib/superadmin/contract";

describe("superadmin permission matching", () => {
  it("supports global and resource wildcards", () => {
    expect(permissionMatches("*", PERMISSIONS.tenantsManage)).toBe(true);
    expect(permissionMatches("tenants.*", PERMISSIONS.tenantsView)).toBe(true);
    expect(permissionMatches(".view", PERMISSIONS.plansView)).toBe(true);
    expect(permissionMatches("tenants.view", PERMISSIONS.tenantsManage)).toBe(false);
  });

  it("checks any/all requirements", () => {
    expect(hasPermission(["tenants.view"], "tenants.view")).toBe(true);
    expect(hasPermission(["tenants.view"], "tenants.manage")).toBe(false);
    expect(hasPermission(["tenants.view"], ["tenants.view", "plans.view"], "all")).toBe(false);
    expect(hasPermission(["tenants.view"], ["tenants.view", "plans.view"], "any")).toBe(true);
    expect(hasPermission(["*"], ["tenants.manage", "finance.manage"], "all")).toBe(true);
  });

  it("read-only preset never grants manage/write permissions", () => {
    expect(READ_ONLY_PERMISSIONS.every((p) => p.endsWith(".view"))).toBe(true);
    expect(hasPermission(READ_ONLY_PERMISSIONS, PERMISSIONS.tenantsView)).toBe(true);
    expect(hasPermission(READ_ONLY_PERMISSIONS, PERMISSIONS.tenantsManage)).toBe(false);
  });
});

describe("normalizePermissions", () => {
  it("accepts strings or objects and removes duplicates", () => {
    expect(normalizePermissions(["tenants.view", "tenants.view"])).toEqual(["tenants.view"]);
    expect(normalizePermissions([{ key: "plans.manage" }, { name: "roles.view" }])).toEqual([
      "plans.manage",
      "roles.view",
    ]);
    expect(normalizePermissions(null)).toEqual([]);
  });
});

describe("contract helpers", () => {
  it("builds kebab-case endpoints with encoded ids", () => {
    expect(superadminEndpoint("support-tickets")).toBe("/superadmin/support-tickets");
    expect(superadminEndpoint("tenants", "shop a/b")).toBe("/superadmin/tenants/shop%20a%2Fb");
  });

  it("labels permissions from backend labels", () => {
    expect(describePermission("tenants.manage")).toEqual({
      group: "Cửa hàng & tên miền",
      label: "Tạo/sửa trạng thái shop, domain, chuyển chủ",
    });
    expect(describePermission("platform.view").label).toBe("Xem tổng quan nền tảng");
  });
});
