import { describe, expect, it, vi } from "vitest";
import {
  adminNavGroups,
  canShowAdminNavItem,
  canShowAdminNavSearchItem,
  type AdminNavItem,
} from "@/components/admin/adminNav";

const findItem = (name: string): AdminNavItem => {
  const item = adminNavGroups.flatMap((group) => group.items).find((entry) => entry.name === name);
  if (!item) throw new Error(`Missing nav item: ${name}`);
  return item;
};

const access = (
  overrides: Partial<{
    role: string | null;
    loading: boolean;
    ownsAnyStore: boolean;
    can: (permission: string) => boolean;
  }> = {},
) => ({
  role: "staff",
  loading: false,
  ownsAnyStore: false,
  can: vi.fn(() => false),
  ...overrides,
});

describe("canShowAdminNavItem", () => {
  it("keeps public announcements visible regardless of loading or permissions", () => {
    const item = findItem("Thông báo nền tảng");

    expect(canShowAdminNavItem(item, access({ loading: true }))).toBe(true);
    expect(canShowAdminNavItem(item, access())).toBe(true);
  });

  it("keeps sidebar public visibility while HEAD quick search still requires can", () => {
    const item = findItem("Thông báo nền tảng");

    expect(canShowAdminNavItem(item, access())).toBe(true);
    expect(canShowAdminNavSearchItem(item, access())).toBe(false);
    expect(canShowAdminNavSearchItem(item, access({ loading: true }))).toBe(true);
    expect(canShowAdminNavSearchItem(item, access({ can: () => true }))).toBe(true);
  });

  it("shows store management only after load when the account owns a store", () => {
    const item = findItem("Quản lý cửa hàng");

    expect(canShowAdminNavItem(item, access({ loading: true, ownsAnyStore: true }))).toBe(false);
    expect(canShowAdminNavItem(item, access({ ownsAnyStore: false }))).toBe(false);
    expect(canShowAdminNavItem(item, access({ ownsAnyStore: true }))).toBe(true);
  });

  it("exposes a single after-sales entry under Bán hàng gated by returns.view", () => {
    const salesGroup = adminNavGroups.find((group) => group.label === "Bán hàng");
    const entries = (salesGroup?.items ?? []).filter(
      (item) => item.href === "/admin/after-sales",
    );
    expect(entries).toHaveLength(1);
    const item = findItem("Đổi trả / Hoàn tiền");
    expect(item.href).toBe("/admin/after-sales");
    expect(item.permission).toBe("returns.view");
    expect(canShowAdminNavItem(item, access({ can: (p) => p === "returns.view" }))).toBe(true);
    expect(canShowAdminNavItem(item, access({ can: (p) => p === "orders.view" }))).toBe(false);
    expect(canShowAdminNavSearchItem(item, access({ can: (p) => p === "returns.view" }))).toBe(true);
  });

  it("restricts owner-only sections and shows permission sections during load", () => {
    const ownerOnly = findItem("Gói cước & thanh toán");
    const permissionItem = findItem("Đơn hàng");

    expect(canShowAdminNavItem(ownerOnly, access({ role: "staff" }))).toBe(false);
    expect(
      canShowAdminNavItem(ownerOnly, access({ role: "owner", can: () => true })),
    ).toBe(true);
    expect(
      canShowAdminNavItem(ownerOnly, access({ role: "owner", loading: true, can: () => true })),
    ).toBe(false);

    expect(canShowAdminNavItem(permissionItem, access({ loading: true }))).toBe(true);
    expect(
      canShowAdminNavItem(
        permissionItem,
        access({ can: (permission) => permission === "orders.view" }),
      ),
    ).toBe(true);
    expect(canShowAdminNavItem(permissionItem, access())).toBe(false);
  });
});
