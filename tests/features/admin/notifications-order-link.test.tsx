import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import api from "@/lib/api";
import NotificationsInbox from "@/features/admin/notifications/NotificationsInbox";
import { QueryWrapper } from "../../support/test-utils";

const state = vi.hoisted(() => ({ tenantId: "shop-a", loading: false, can: (p: string) => p === "orders.view" }));
vi.mock("@/components/admin/AdminAccessProvider", () => ({ useAdminAccess: () => state }));
vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams("orderId=42") }));
vi.mock("@/lib/api", async () => (await import("../../support/test-mocks")).createApiMockModule(["get", "put"]));

const notice = { id: 42, order_number: "ORD-42", customer_name: "Test buyer", grand_total: "20000", created_at: "2026-12-26T03:00:00Z", read_at: null, is_unread: true };
beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(api.get).mockImplementation(async url => url === "/admin/order-notifications"
    ? { data: { data: [notice], meta: { current_page: 1, last_page: 1, per_page: 15, total: 1, unread_count: 1 } } } as never
    : { data: { data: notice } } as never);
  vi.mocked(api.put).mockResolvedValue({ status: 204 } as never);
});
afterEach(cleanup);

describe("notification links", () => {
  it("retains the existing separate read flow while linking both order numbers directly", async () => {
    render(<NotificationsInbox tenantId="shop-a" />, { wrapper: QueryWrapper });
    await waitFor(() => expect(screen.getAllByRole("link", { name: "ORD-42" })).toHaveLength(2));
    for (const link of screen.getAllByRole("link", { name: "ORD-42" })) expect(link.getAttribute("href")).toBe("/admin/orders/42");
    expect(screen.getByRole("link", { name: "Xem thông báo của đơn ORD-42" }).getAttribute("href")).toBe("/admin/notifications?orderId=42");
    expect(screen.getByRole("link", { name: "Xem đơn hàng" }).getAttribute("href")).toBe("/admin/orders/42");
    await waitFor(() => expect(api.put).toHaveBeenCalledExactlyOnceWith("/admin/order-notifications/42/read", undefined, { headers: { "X-Tenant-Id": "shop-a" } }));
    expect(document.querySelector("a a")).toBeNull();
  });
});
