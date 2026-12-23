import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import api from "@/lib/api";
import OrderDetailDialog, { type OrderItem } from "@/components/admin/OrderDetailDialog";
import { QueryWrapper } from "../../support/test-utils";

const accessState = vi.hoisted(() => ({
  role: "owner" as string | null,
  tenantId: "shop-a" as string | null,
  loading: false,
  permissions: ["*"] as string[],
}));

vi.mock("@/components/admin/AdminAccessProvider", async () =>
  (await import("../../support/test-mocks")).createPermissionsAccessMockModule(accessState),
);
vi.mock("next/link", async () => (await import("../../support/test-mocks")).createLinkMockModule());
vi.mock("@/lib/api", async () =>
  (await import("../../support/test-mocks")).createApiMockModule(["get", "post"]),
);
vi.mock("sonner", async () =>
  (await import("../../support/test-mocks")).createSonnerMockModule(["success", "error"]),
);

const order: OrderItem = {
  id: 11,
  order_number: "ORD-PAY-1",
  customer_name: "Nguyễn Văn A",
  customer_phone: "0909123456",
  status: "completed",
  financial_status: "paid",
  fulfillment_status: "delivered",
  payment_method: "cod",
  subtotal: 360000,
  discount_total: 0,
  shipping_total: 0,
  grand_total: 360000,
  created_at: "2026-12-01T08:00:00Z",
  shipping_address: { address: "12 Đường Test" },
  items: [
    {
      id: 1,
      product_name: "Quần nam",
      sku: "SKU-1",
      price: 360000,
      quantity: 1,
      total: 360000,
    },
  ],
};

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.mocked(api.get).mockReset();
  vi.mocked(api.post).mockReset();
});

beforeEach(() => {
  accessState.permissions = ["*"];
  vi.mocked(api.get).mockImplementation(async (url: string) => {
    if (url === "/admin/orders/11/requests") {
      return { data: { data: [], meta: {} } } as never;
    }
    return { data: { data: [], meta: {} } } as never;
  });
});

describe("OrderDetailDialog payment operations", () => {
  it("renders in-context invoice issuance and loads after-sales by exact order_id without fuzzy links or duplicate legacy refund controls", async () => {
    vi.mocked(api.post).mockResolvedValue({
      data: { data: { id: 7, order_id: 11, invoice_number: "HD-11", status: "issued" } },
    } as never);

    render(
      <QueryWrapper>
        <OrderDetailDialog
          order={{
            ...order,
            refunds: [
              {
                id: 88,
                amount_dong: 50000,
                status: "approved",
                after_sale_request_id: 99,
              },
            ],
          }}
          isUpdating={false}
          onClose={vi.fn()}
          onUpdateStatus={vi.fn()}
        />
      </QueryWrapper>,
    );

    expect(screen.getByRole("button", { name: "Xuất hóa đơn" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Yêu cầu hoàn tiền" })).toBeNull();
    await waitFor(() =>
      expect(api.get).toHaveBeenCalledWith(
        "/admin/after-sales",
        expect.objectContaining({
          params: { order_id: 11, per_page: 100 },
          headers: { "X-Tenant-Id": "shop-a" },
        }),
      ),
    );
    expect(
      screen.queryByRole("link", { name: /Đổi trả \/ Hoàn tiền/ }),
    ).toBeNull();
    expect(screen.queryByText("Đổi trả / Hoàn tiền")).toBeNull();
    expect(screen.queryByText("Hoàn tiền thủ công")).toBeNull();
    expect(screen.queryByRole("button", { name: "Duyệt" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Xác nhận đã hoàn" })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Xuất hóa đơn" }));
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith("/admin/invoices", { order_id: 11 }),
    );
    expect(await screen.findByText("HD-11")).toBeTruthy();
  });

  it("hides invoice and after-sales actions when the member has no matching permission", () => {
    accessState.permissions = ["orders.view"];
    vi.mocked(api.get).mockClear();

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

    expect(screen.queryByRole("button", { name: "Xuất hóa đơn" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Yêu cầu hoàn tiền" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Duyệt" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Xác nhận đã hoàn" })).toBeNull();
    expect(
      vi.mocked(api.get).mock.calls.some(([url]) => url === "/admin/after-sales"),
    ).toBe(false);
  });
});
