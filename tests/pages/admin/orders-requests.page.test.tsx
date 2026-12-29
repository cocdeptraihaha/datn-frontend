import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import api from "@/lib/api";
import { QueryWrapper } from "../../support/test-utils";
import OrderDetailPage from "@/app/(app)/admin/orders/[identifier]/page";

const { pushMock } = vi.hoisted(() => ({ pushMock: vi.fn() }));

vi.mock("@/lib/api", async () =>
  (await import("../../support/test-mocks")).createApiMockModule(
    ["get", "post", "put"],
    { tenantIdKey: true },
  ),
);
vi.mock("sonner", async () =>
  (await import("../../support/test-mocks")).createSonnerMockModule(["error", "success"]),
);
vi.mock("next/navigation", async () =>
  (await import("../../support/test-mocks")).createNavigationMockModule({
    push: pushMock,
    params: { identifier: "42" },
  }),
);
vi.mock("@/components/admin/AdminAccessProvider", async () =>
  (await import("../../support/test-mocks")).createAdminAccessMockModule(() => ({
    can: () => true,
    tenantId: "tenant-1",
    loading: false,
  })),
);

const order = {
  id: 42,
  order_number: "ORD-42",
  status: "confirmed",
  financial_status: "pending",
  fulfillment_status: "unfulfilled",
  payment_method: "cod",
  grand_total: 360000,
  subtotal: 360000,
  shipping_fee: 0,
  tax_amount: 0,
  total_amount: 360000,
  created_at: "2026-12-01T00:00:00Z",
  customer_name: "Nguyễn Văn A",
  customer_phone: "0909000111",
  shipping_address: { address: "12 Test", city: "TP.HCM" },
  allowed_actions: [],
  items: [{ id: 1, product_name: "Áo", price: 360000, quantity: 1 }],
};

const get = api.get as unknown as ReturnType<typeof vi.fn>;
const post = api.post as unknown as ReturnType<typeof vi.fn>;

const requestGetCalls = () =>
  get.mock.calls.filter(([url]) => url === "/admin/orders/42/requests").length;

afterEach(cleanup);

describe("admin order detail request panel", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    get.mockImplementation(async (url: string) => {
      if (url === "/admin/after-sales") {
        return { data: { data: [], meta: {} } };
      }
      if (url === "/admin/orders/42/requests") {
        return {
          data: {
            data: [
              {
                id: 71,
                type: "return",
                status: "pending",
                reason: "Khách đổi size",
                items: [{ order_item_id: 1, quantity: 1 }],
                created_at: "2026-12-20T10:00:00Z",
              },
            ],
          },
        };
      }
      return { data: { data: order } };
    });
  });

  it("surfaces pending legacy requests collapsed and lets the merchant approve from the page", async () => {
    post.mockResolvedValue({ data: { data: { id: 71, status: "approved" } } });

    render(<OrderDetailPage />, { wrapper: QueryWrapper });

    await screen.findByText(/ORD-42/);
    expect(
      (await screen.findByTestId("pending-request-badge")).textContent,
    ).toContain("1 chờ duyệt");
    expect(requestGetCalls()).toBe(1);
    expect(screen.queryByText("Khách đổi size")).toBeNull();

    fireEvent.click(screen.getByTestId("legacy-order-panel-toggle"));
    await screen.findByText("Khách đổi size");
    expect(requestGetCalls()).toBe(1);

    fireEvent.change(screen.getByLabelText("Ghi chú quyết định"), {
      target: { value: "Đủ điều kiện" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Duyệt" }));

    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(
        "/admin/orders/42/requests/71/decision",
        { status: "approved", decision_note: "Đủ điều kiện" },
        { headers: { "X-Tenant-Id": "tenant-1" } },
      ),
    );
  });
});
