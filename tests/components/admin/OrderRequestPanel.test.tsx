import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import api from "@/lib/api";
import { toast } from "sonner";
import OrderRequestPanel from "@/features/admin/orders/OrderRequestPanel";
import OrderDetailDialog, { type OrderItem } from "@/components/admin/OrderDetailDialog";
import { QueryWrapper } from "../../support/test-utils";

const permissions = vi.hoisted(() => ({
  current: ["orders.view", "orders.update_status"] as string[],
}));

vi.mock("@/lib/api", async () =>
  (await import("../../support/test-mocks")).createApiMockModule(["get", "post"]),
);
vi.mock("sonner", async () =>
  (await import("../../support/test-mocks")).createSonnerMockModule([
    "success",
    "error",
  ]),
);
vi.mock("@/components/admin/AdminAccessProvider", async () =>
  (await import("../../support/test-mocks")).createAdminAccessMockModule(() => ({
    can: (permission: string) => permissions.current.includes(permission),
    tenantId: "tenant-1",
    loading: false,
  })),
);

const get = api.get as unknown as ReturnType<typeof vi.fn>;
const post = api.post as unknown as ReturnType<typeof vi.fn>;

const items = [
  { id: 1, product_name: "Áo", variant_title: "Đỏ / M", sku: "AO-DM" },
];

const pendingReturn = {
  id: 71,
  type: "return",
  status: "pending",
  reason: "Khách đổi size",
  items: [{ order_item_id: 1, quantity: 1 }],
  amount_dong: null,
  decision_note: null,
  created_at: "2026-12-20T10:00:00Z",
};

const approvedRefund = {
  id: 72,
  type: "refund",
  status: "approved",
  reason: "Thừa tiền",
  items: null,
  amount_dong: 50000,
  decision_note: "Đồng ý",
  created_at: "2026-12-20T09:00:00Z",
};

beforeEach(() => {
  vi.resetAllMocks();
  permissions.current = ["orders.view", "orders.update_status"];
});

afterEach(cleanup);

describe("merchant order request panel", () => {
  it("shows the pending badge before expanding, fetches once and saves a decision with backend refresh", async () => {
    type TestRequest = {
      id: number;
      type: string;
      status: string;
      reason?: string;
      items?: Array<{ order_item_id: number; quantity: number }> | null;
      amount_dong?: number | null;
      decision_note?: string | null;
      created_at?: string;
    };
    let requests: TestRequest[] = [pendingReturn, approvedRefund];
    get.mockImplementation(async () => ({ data: { data: requests } }));
    post.mockImplementation(async (_url: string, body: { status: string; decision_note: string }) => {
      requests = requests.map((request) =>
        request.id === 71
          ? { ...request, status: body.status, decision_note: body.decision_note }
          : request,
      );
      return { data: { data: requests[0] } };
    });

    render(
      <QueryWrapper>
        <OrderRequestPanel orderId={42} items={items} />
      </QueryWrapper>,
    );

    const badge = await screen.findByTestId("pending-request-badge");
    expect(badge.textContent).toContain("1 chờ duyệt");
    expect(screen.getByRole("button", { name: "Xem yêu cầu" }).getAttribute("aria-expanded")).toBe("false");
    expect(get).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: "Xem yêu cầu" }));
    expect(await screen.findByText("Khách đổi size")).toBeTruthy();
    expect(get).toHaveBeenCalledTimes(1);
    expect(get).toHaveBeenCalledWith("/admin/orders/42/requests", {
      signal: expect.anything(),
    });
    expect(screen.getByText("Chờ duyệt")).toBeTruthy();
    expect(screen.getByText("Đã duyệt")).toBeTruthy();
    expect(screen.getByText("Hoàn tiền")).toBeTruthy();
    expect(screen.getByText(/50\.000/)).toBeTruthy();
    expect(screen.getByText("Áo (Đỏ / M) × 1")).toBeTruthy();
    expect(screen.getByText("Ghi chú quyết định: Đồng ý")).toBeTruthy();

    fireEvent.change(screen.getByLabelText("Ghi chú quyết định"), {
      target: { value: "Không đúng điều kiện" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Từ chối" }));

    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(
        "/admin/orders/42/requests/71/decision",
        { status: "rejected", decision_note: "Không đúng điều kiện" },
      ),
    );
    await waitFor(() =>
      expect(screen.getByText("Ghi chú quyết định: Không đúng điều kiện")).toBeTruthy(),
    );
    expect(screen.getByText("Đã từ chối")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Duyệt" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Từ chối" })).toBeNull();
    expect(get.mock.calls.length).toBeGreaterThanOrEqual(2);
    expect(toast.success).toHaveBeenCalled();
  });

  it("keeps the request visible and surfaces a decision error", async () => {
    get.mockResolvedValue({ data: { data: [pendingReturn] } });
    post.mockRejectedValue({
      response: { status: 422, data: { message: "Không thể lưu quyết định." } },
    });

    render(
      <QueryWrapper>
        <OrderRequestPanel orderId={42} items={items} />
      </QueryWrapper>,
    );

    await screen.findByTestId("pending-request-badge");
    fireEvent.click(screen.getByRole("button", { name: "Xem yêu cầu" }));
    await screen.findByText("Khách đổi size");
    fireEvent.click(screen.getByRole("button", { name: "Duyệt" }));

    expect(await screen.findByText("Không thể lưu quyết định.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Duyệt" })).toBeTruthy();
    expect(toast.error).toHaveBeenCalledWith("Không thể lưu quyết định.");
  });

  it("shows requests but hides decision controls without orders.update_status", async () => {
    permissions.current = ["orders.view"];
    get.mockResolvedValue({ data: { data: [pendingReturn] } });

    render(
      <QueryWrapper>
        <OrderRequestPanel orderId={42} items={items} />
      </QueryWrapper>,
    );

    expect(
      (await screen.findByTestId("pending-request-badge")).textContent,
    ).toContain("1 chờ duyệt");
    fireEvent.click(screen.getByRole("button", { name: "Xem yêu cầu" }));

    expect(await screen.findByText("Khách đổi size")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Duyệt" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Từ chối" })).toBeNull();
    expect(screen.queryByLabelText("Ghi chú quyết định")).toBeNull();
    expect(
      screen.getByText("Bạn không có quyền quyết định yêu cầu này."),
    ).toBeTruthy();
    expect(get).toHaveBeenCalledTimes(1);
  });

  it("hides the panel and skips fetching without orders.view", () => {
    permissions.current = [];

    render(
      <QueryWrapper>
        <OrderRequestPanel orderId={42} items={items} />
      </QueryWrapper>,
    );

    expect(
      screen.queryByRole("heading", { name: "Yêu cầu từ khách" }),
    ).toBeNull();
    expect(get).not.toHaveBeenCalled();
  });

  it("is reachable from the merchant order detail dialog with the pending badge visible", async () => {
    const requests = [pendingReturn];
    get.mockResolvedValue({ data: { data: requests } });
    post.mockResolvedValue({ data: { data: requests[0] } });
    const order: OrderItem = {
      id: 11,
      order_number: "ORD-11",
      customer_name: "Nguyễn Văn A",
      customer_phone: "0909000111",
      status: "delivered",
      financial_status: "paid",
      fulfillment_status: "delivered",
      payment_method: "cod",
      subtotal: 150000,
      shipping_total: 0,
      grand_total: 150000,
      created_at: "2026-12-20T08:00:00Z",
      shipping_address: { address: "12 Test" },
      allowed_actions: [],
      items: [
        { id: 1, product_name: "Áo", variant_title: "Đỏ / M", price: 150000, quantity: 1, total: 150000 },
      ],
    };

    render(
      <QueryWrapper>
        <OrderDetailDialog
          order={order}
          isUpdating={false}
          onClose={vi.fn()}
          onUpdateStatus={vi.fn()}
        />
      </QueryWrapper>,
    );

    expect(
      (await screen.findByTestId("pending-request-badge")).textContent,
    ).toContain("1 chờ duyệt");
    fireEvent.click(screen.getByRole("button", { name: "Xem yêu cầu" }));
    await screen.findByText("Khách đổi size");
    fireEvent.click(screen.getByRole("button", { name: "Duyệt" }));

    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(
        "/admin/orders/11/requests/71/decision",
        { status: "approved", decision_note: "" },
      ),
    );
  });
});
