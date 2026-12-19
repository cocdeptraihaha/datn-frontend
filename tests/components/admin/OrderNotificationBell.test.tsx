import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import api from "@/lib/api";
import { createTestQueryClient } from "../../support/test-utils";
import { OrderNotificationBell } from "@/components/admin/OrderNotificationBell";
import NotificationDetail from "@/features/admin/notifications/NotificationDetail";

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

let unreadCount = 2;

const notice = {
  id: 7,
  order_number: "ORD-7",
  customer_name: "Khách A",
  grand_total: "250000",
  created_at: "2026-12-17T09:00:00Z",
};

afterEach(cleanup);

describe("OrderNotificationBell unread badge updates", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    unreadCount = 2;
    vi.mocked(api.get).mockImplementation(async (url: string) => {
      if (url === "/admin/order-notifications") {
        return {
          data: {
            data: [
              {
                ...notice,
                is_unread: unreadCount > 0,
                read_at: unreadCount > 0 ? null : "2026-12-17T10:00:00Z",
              },
            ],
            meta: {
              current_page: 1,
              last_page: 1,
              per_page: 5,
              total: 1,
              unread_count: unreadCount,
            },
          },
        };
      }
      if (url === "/admin/order-notifications/7") {
        return {
          data: {
            data: { ...notice, is_unread: true, read_at: null },
          },
        };
      }
      throw new Error(`Unexpected GET ${url}`);
    });
    vi.mocked(api.put).mockImplementation(async () => {
      unreadCount = 1;
      return { data: {} };
    });
  });

  it("refreshes the unread count after opening and marking a notification read", async () => {
    const client = createTestQueryClient();
    render(
      <QueryClientProvider client={client}>
        <OrderNotificationBell />
        <NotificationDetail tenantId="tenant-1" orderId={7} />
      </QueryClientProvider>,
    );

    const bell = await screen.findByRole("button", {
      name: "Thông báo, 2 chưa đọc",
    });
    expect(bell.textContent).toBe("2");
    expect(await screen.findByText("Đơn hàng ORD-7 đã được đặt")).toBeTruthy();

    await waitFor(() =>
      expect(api.put).toHaveBeenCalledWith(
        "/admin/order-notifications/7/read",
        undefined,
        { headers: { "X-Tenant-Id": "tenant-1" } },
      ),
    );
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Thông báo, 1 chưa đọc" }),
      ).toBeTruthy(),
    );
  });
});
