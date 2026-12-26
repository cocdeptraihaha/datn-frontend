import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import OrderNumberLink, { adminOrderHref } from "@/components/admin/OrderNumberLink";

const state = vi.hoisted(() => ({
  tenantId: "shop-a" as string | null,
  loading: false,
  switchingStoreId: null as string | null,
  can: (permission: string): boolean => permission === "orders.view",
}));
vi.mock("@/components/admin/AdminAccessProvider", () => ({
  useAdminAccess: () => state,
}));

afterEach(cleanup);
beforeEach(() => {
  state.tenantId = "shop-a";
  state.loading = false;
  state.switchingStoreId = null;
  state.can = permission => permission === "orders.view";
});

describe("OrderNumberLink", () => {
  it("links only the server-provided positive integer ID, not the display number", () => {
    render(<OrderNumberLink orderId={42} orderNumber="ORD-ABC/123" />);
    expect(screen.getByRole("link", { name: "ORD-ABC/123" }).getAttribute("href")).toBe("/admin/orders/42");
    expect(adminOrderHref("42")).toBe("/admin/orders/42");
    for (const value of [undefined, null, 0, -1, 4.2, Infinity, Number.MAX_SAFE_INTEGER + 1, "ORD-42", "42?evil", "../42", "1e2", "0", " 42 "]) {
      expect(adminOrderHref(value)).toBeNull();
    }
  });

  it("preserves a number-only reference as text instead of guessing an order ID", () => {
    render(<OrderNumberLink orderId={null} orderNumber="ORD-42" />);
    expect(screen.getByText("ORD-42")).toBeTruthy();
    expect(screen.queryByRole("link")).toBeNull();
  });

  it("withholds navigation for no grant, missing tenant, mismatched tenant or a shop switch", () => {
    const { rerender } = render(<OrderNumberLink orderId="42" orderNumber="ORD-42" tenantId="shop-a" />);
    expect(screen.getByRole("link").getAttribute("href")).toBe("/admin/orders/42");
    state.can = () => false;
    rerender(<OrderNumberLink orderId="42" orderNumber="ORD-42" tenantId="shop-a" />);
    expect(screen.queryByRole("link")).toBeNull();
    state.can = () => true;
    state.tenantId = "shop-b";
    rerender(<OrderNumberLink orderId="42" orderNumber="ORD-42" tenantId="shop-a" />);
    expect(screen.queryByRole("link")).toBeNull();
    state.tenantId = "shop-a";
    state.switchingStoreId = "shop-b";
    rerender(<OrderNumberLink orderId="42" orderNumber="ORD-42" tenantId="shop-a" />);
    expect(screen.queryByRole("link")).toBeNull();
    state.switchingStoreId = null;
    state.tenantId = null;
    rerender(<OrderNumberLink orderId="42" orderNumber="ORD-42" />);
    expect(screen.queryByRole("link")).toBeNull();
  });

  it("does not navigate from a pending operation, uses readable fallback for records with no ID", () => {
    const { rerender } = render(<OrderNumberLink orderId={42} orderNumber="ORD-42" disabled />);
    expect(screen.queryByRole("link")).toBeNull();
    rerender(<OrderNumberLink orderId={undefined} fallback="Không gắn đơn" />);
    expect(screen.getByText("Không gắn đơn")).toBeTruthy();
    expect(screen.queryByRole("link")).toBeNull();
  });
});
