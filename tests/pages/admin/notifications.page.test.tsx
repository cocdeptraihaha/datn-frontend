import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import api from "@/lib/api";
import { QueryWrapper } from "../../support/test-utils";
import NotificationsPage from "@/app/(app)/admin/notifications/page";

const navigation = vi.hoisted(() => ({ search: "" }));

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(navigation.search),
}));
vi.mock("next/link", async () => (await import("../../support/test-mocks")).createLinkMockModule());
vi.mock("@/lib/api", async () =>
  (await import("../../support/test-mocks")).createApiMockModule(["get", "put"], { tenantIdKey: true }),
);
vi.mock("@/components/admin/AdminAccessProvider", () => ({
  useAdminAccess: () => ({
    can: (permission: string) => permission === "orders.view",
    tenantId: "tenant-1",
    loading: false,
  }),
}));

let read = false;

const notice = {
  id: 7,
  order_number: "ORD-7",
  customer_name: "Khách A",
  grand_total: "250000",
  created_at: "2026-12-17T09:00:00Z",
};

afterEach(cleanup);

describe("admin order notifications page", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    navigation.search = "";
    read = false;
    vi.mocked(api.get).mockImplementation(async (url: string) => {
      if (url === "/admin/order-notifications") {
        return {
          data: {
            data: [
              {
                ...notice,
                is_unread: !read,
                read_at: read ? "2026-12-17T10:00:00Z" : null,
              },
            ],
            meta: {
              current_page: 1,
              last_page: 1,
              per_page: 15,
              total: 1,
              unread_count: read ? 0 : 1,
            },
          },
        };
      }
      if (url === "/admin/order-notifications/7") {
        return {
          data: {
            data: {
              ...notice,
              is_unread: !read,
              read_at: read ? "2026-12-17T10:00:00Z" : null,
            },
          },
        };
      }
      throw new Error(`Unexpected GET ${url}`);
    });
    vi.mocked(api.put).mockImplementation(async () => {
      read = true;
      return { data: {} };
    });
  });

  it("opens the deep-linked notification, marks it read, refreshes the list and links to the order", async () => {
    navigation.search = "orderId=7";

    render(<NotificationsPage />, { wrapper: QueryWrapper });

    await screen.findByText("Đơn hàng ORD-7 đã được đặt");
    await waitFor(() =>
      expect(
        screen.getAllByText("Đơn hàng ORD-7 đã được đặt").length,
      ).toBeGreaterThanOrEqual(2),
    );
    const orderLink = screen.getByRole("link", { name: /Xem đơn hàng/ });
    expect(orderLink.getAttribute("href")).toBe("/admin/orders?orderId=7");

    await waitFor(() =>
      expect(api.put).toHaveBeenCalledWith(
        "/admin/order-notifications/7/read",
        undefined,
        { headers: { "X-Tenant-Id": "tenant-1" } },
      ),
    );
    await waitFor(() =>
      expect(
        vi
          .mocked(api.get)
          .mock.calls.filter(([url]) => url === "/admin/order-notifications").length,
      ).toBeGreaterThanOrEqual(2),
    );
    expect(await screen.findByText(/Đã đọc/)).toBeTruthy();
  });

  it("shows an invalid link error when orderId is not a positive integer", async () => {
    navigation.search = "orderId=abc";

    render(<NotificationsPage />, { wrapper: QueryWrapper });

    expect(
      await screen.findByText("Mã thông báo không hợp lệ."),
    ).toBeTruthy();
  });
});
