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
  it("renders in-context invoice issuance and refund request for a paid order", async () => {
    vi.mocked(api.post).mockResolvedValue({
      data: { data: { id: 7, order_id: 11, invoice_number: "HD-11", status: "issued" } },
    } as never);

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

    expect(screen.getByRole("button", { name: "Xuất hóa đơn" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Yêu cầu hoàn tiền" })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Xuất hóa đơn" }));
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith("/admin/invoices", { order_id: 11 }),
    );
    expect(await screen.findByText("HD-11")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Yêu cầu hoàn tiền" }));
    expect(await screen.findByRole("dialog", { name: "Yêu cầu hoàn tiền" })).toBeTruthy();
  });

  it("hides invoice and refund actions when the member has no matching permission", () => {
    accessState.permissions = ["orders.view"];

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
  });
});
