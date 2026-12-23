import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import customerApi from "@/lib/customerApi";
import { toast } from "sonner";
import { QueryWrapper } from "../../support/test-utils";
import AccountOrderDetail from "@/features/storefront/account/AccountOrderDetail";

const { addMock } = vi.hoisted(() => ({ addMock: vi.fn() }));

vi.mock("@/lib/customerApi", () => ({
  default: { get: vi.fn(), post: vi.fn() },
}));
vi.mock("@/features/cart/queries", () => ({
  useAddCartItemMutation: () => ({ mutateAsync: addMock }),
}));
vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

const customerGet = customerApi.get as unknown as ReturnType<typeof vi.fn>;
const customerPost = customerApi.post as unknown as ReturnType<typeof vi.fn>;

const baseOrder = {
  id: 42,
  order_number: "ORD-42",
  status: "confirmed",
  financial_status: "paid",
  fulfillment_status: "fulfilled",
  payment_method: "banking",
  customer_name: "Nguyễn Văn A",
  customer_phone: "0909000111",
  subtotal: 300000,
  discount_total: 20000,
  shipping_total: 15000,
  grand_total: 295000,
  created_at: "2026-12-20T08:00:00Z",
  shipping_address: {
    address: "12 Lê Lợi",
    ward: "Bến Thành",
    district: "Quận 1",
    city: "TP.HCM",
  },
  items: [
    {
      id: 1,
      variant_id: 11,
      product_name: "Áo",
      variant_title: "Đỏ / M",
      sku: "AO-DM",
      price: 150000,
      quantity: 2,
      total: 300000,
      options_snapshot: { "Màu sắc": "Đỏ", "Kích thước": "M" },
    },
    {
      id: 2,
      variant_id: 22,
      product_name: "Quần",
      sku: "QUAN-L",
      price: 100000,
      quantity: 1,
      total: 100000,
    },
    {
      id: 3,
      variant_id: null,
      product_name: "Khuyến mãi",
      quantity: 1,
      total: 0,
    },
  ],
};

const baseActions = {
  can_cancel: true,
  can_request_return: true,
  can_request_refund: true,
  refundable_dong: 295000,
  requests: [
    {
      id: 7,
      type: "return",
      status: "pending",
      reason: "Đổi size",
      items: [{ order_item_id: 1, quantity: 1 }],
      decision_note: null,
      created_at: "2026-12-20T10:00:00Z",
    },
    {
      id: 8,
      type: "refund",
      status: "approved",
      reason: "Thừa tiền",
      amount_dong: 50000,
      decision_note: "Đồng ý",
      created_at: "2026-12-20T09:00:00Z",
    },
  ],
  returns: [
    { id: 3, status: "restocked", items: [{ order_item_id: 1, quantity: 1 }], created_at: "2026-12-20T11:00:00Z", reason: "Lý do cũ" },
    { id: 5, status: "weird_state", created_at: "2026-12-20T11:10:00Z" },
  ],
  refunds: [
    {
      id: 4,
      amount_dong: 50000,
      status: "refunded",
      created_at: "2026-12-20T11:30:00Z",
      reason: "Lý do cũ",
      amount: 999,
      decision_note: "Ghi chú cũ",
    },
  ],
  returnable_items: [{ order_item_id: 1, quantity: 1 }],
};

const mockQueries = (actions = baseActions) => {
  customerGet.mockImplementation(async (url: string) => {
    if (url === "/customer/orders/ORD-42/actions") {
      return { data: { data: actions } };
    }
    if (url === "/customer/orders/ORD-42") {
      return { data: { data: baseOrder } };
    }
    throw new Error(`Unexpected GET ${url}`);
  });
};

const renderDetail = () =>
  render(
    <QueryWrapper>
      <AccountOrderDetail order={baseOrder} />
    </QueryWrapper>,
  );

afterEach(cleanup);

describe("customer order detail", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mockQueries();
  });

  it("shows shipment progress, snapshot lines, address, payment and totals", async () => {
    const { container } = renderDetail();

    await screen.findByText("Tiến trình giao hàng");
    expect(screen.getByText("Đỏ / M")).toBeTruthy();
    expect(screen.queryByText(/SKU/)).toBeNull();
    expect(screen.queryByText(/Màu sắc/)).toBeNull();
    expect(screen.getByText(/2 × 150\.000/)).toBeTruthy();
    expect(
      screen.getByText("12 Lê Lợi, Bến Thành, Quận 1, TP.HCM"),
    ).toBeTruthy();
    expect(screen.getByText("Nguyễn Văn A")).toBeTruthy();
    expect(screen.getByText("VietQR")).toBeTruthy();
    expect(screen.getByText("Tạm tính")).toBeTruthy();
    expect(screen.getAllByText(/300\.000/).length).toBeGreaterThan(0);
    expect(screen.getByText(/−20\.000/)).toBeTruthy();
    expect(screen.getByText(/295\.000/)).toBeTruthy();
    expect(container.querySelector('[aria-current="step"]')?.textContent).toBe(
      "Đang giao",
    );
    expect(screen.queryByText(/Trạng thái hiện tại/)).toBeNull();
  });

  it("tracks requests, decisions and actual returns and refunds", async () => {
    renderDetail();

    await screen.findByText("Yêu cầu của bạn");
    expect(screen.getAllByText("Đổi size").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Chờ duyệt").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Đã duyệt").length).toBeGreaterThan(0);
    expect(screen.getByText("Ghi chú quyết định: Đồng ý")).toBeTruthy();
    expect(screen.getByText("Phiếu trả hàng")).toBeTruthy();
    expect(screen.getByText("Đã nhập kho")).toBeTruthy();
    expect(screen.getByText("Đang xử lý")).toBeTruthy();
    expect(screen.queryByText("weird_state")).toBeNull();
    expect(screen.getByText("Đã hoàn tiền")).toBeTruthy();
    expect(screen.getByText(/^50\.000/)).toBeTruthy();
    expect(screen.getAllByText("Áo (Đỏ / M) × 1").length).toBeGreaterThanOrEqual(2);
    expect(screen.queryByText("Lý do cũ")).toBeNull();
    expect(screen.queryByText("Ghi chú cũ")).toBeNull();
    expect(screen.queryByText(/999/)).toBeNull();
  });

  it("cancels only after confirmation and posts the order number", async () => {
    const confirmSpy = vi.spyOn(window, "confirm").mockReturnValueOnce(false);
    renderDetail();

    fireEvent.click(await screen.findByRole("button", { name: "Hủy đơn hàng" }));
    expect(confirmSpy).toHaveBeenCalledWith(
      expect.stringContaining("ORD-42"),
    );
    expect(customerPost).not.toHaveBeenCalled();

    confirmSpy.mockReturnValueOnce(true);
    customerPost.mockResolvedValue({ data: { data: { status: "cancelled" } } });
    fireEvent.click(screen.getByRole("button", { name: "Hủy đơn hàng" }));

    await waitFor(() =>
      expect(customerPost).toHaveBeenCalledWith(
        "/customer/orders/ORD-42/cancel",
      ),
    );
    await waitFor(() =>
      expect(screen.queryByRole("button", { name: "Hủy đơn hàng" })).toBeNull(),
    );
    expect(screen.getByText("Đơn hàng đã hủy.")).toBeTruthy();
    expect(customerPost).toHaveBeenCalledTimes(1);
  });

  it("submits a return request with selected items and an idempotency key", async () => {
    customerPost.mockResolvedValue({ data: { data: { id: 20 } } });
    renderDetail();

    fireEvent.click(
      await screen.findByRole("button", { name: "Yêu cầu trả hàng" }),
    );
    fireEvent.change(screen.getByLabelText("Số lượng trả Áo (Đỏ / M)"), {
      target: { value: "1" },
    });
    fireEvent.change(screen.getByLabelText("Lý do trả hàng"), {
      target: { value: "Khách đổi size" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Gửi yêu cầu trả hàng" }),
    );

    await waitFor(() =>
      expect(customerPost).toHaveBeenCalledWith(
        "/customer/orders/ORD-42/requests",
        {
          type: "return",
          reason: "Khách đổi size",
          items: [{ order_item_id: 1, quantity: 1 }],
          idempotency_key: expect.stringMatching(
            /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
          ),
        },
      ),
    );
  });

  it("validates and submits a refund request bounded by the refundable amount", async () => {
    customerPost.mockResolvedValue({ data: { data: { id: 21 } } });
    renderDetail();

    fireEvent.click(
      await screen.findByRole("button", { name: "Yêu cầu hoàn tiền" }),
    );
    const amount = screen.getByLabelText("Số tiền hoàn (VND)") as HTMLInputElement;
    expect(amount.value).toBe("295.000");
    fireEvent.change(amount, { target: { value: "999.999" } });
    fireEvent.change(screen.getByLabelText("Lý do hoàn tiền"), {
      target: { value: "Thừa tiền" },
    });
    expect(
      screen.getByText(/Số tiền hoàn không được vượt quá 295\.000/),
    ).toBeTruthy();
    expect(
      screen
        .getByRole("button", { name: "Gửi yêu cầu hoàn tiền" })
        .hasAttribute("disabled"),
    ).toBe(true);
    expect(customerPost).not.toHaveBeenCalled();

    fireEvent.change(amount, { target: { value: "50.000" } });
    fireEvent.click(
      screen.getByRole("button", { name: "Gửi yêu cầu hoàn tiền" }),
    );

    await waitFor(() =>
      expect(customerPost).toHaveBeenCalledWith(
        "/customer/orders/ORD-42/requests",
        {
          type: "refund",
          reason: "Thừa tiền",
          amount_dong: 50000,
          idempotency_key: expect.stringMatching(
            /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
          ),
        },
      ),
    );
  });

  it("buys again into the current cart and reports missing or unavailable variants", async () => {
    addMock.mockImplementation(async ({ variant_id }: { variant_id: number }) => {
      if (variant_id === 11) return undefined;
      throw {
        response: {
          status: 422,
          data: { message: "Số lượng tồn kho không đủ." },
        },
      };
    });
    renderDetail();

    fireEvent.click(await screen.findByRole("button", { name: "Mua lại" }));

    await waitFor(() => expect(addMock).toHaveBeenCalledTimes(2));
    expect(addMock).toHaveBeenCalledWith({ variant_id: 11, quantity: 2 });
    expect(addMock).toHaveBeenCalledWith({ variant_id: 22, quantity: 1 });
    expect(addMock).not.toHaveBeenCalledWith(
      expect.objectContaining({ variant_id: 0 }),
    );
    await waitFor(() => expect(toast.error).toHaveBeenCalled());
    expect(vi.mocked(toast.error).mock.calls.at(-1)?.[0]).toContain("Đã thêm 1 sản phẩm");
    expect(vi.mocked(toast.error).mock.calls.at(-1)?.[0]).toContain("Khuyến mãi");
    expect(vi.mocked(toast.error).mock.calls.at(-1)?.[0]).toContain(
      "Số lượng tồn kho không đủ.",
    );
  });

  it("steps the return quantity with accessible controls and highlights the active action", async () => {
    renderDetail();
    const returnButton = await screen.findByRole("button", {
      name: "Yêu cầu trả hàng",
    });
    expect(returnButton.getAttribute("aria-expanded")).toBe("false");
    expect(returnButton.className).not.toContain("border-tenant-primary");
    fireEvent.click(returnButton);
    expect(returnButton.getAttribute("aria-expanded")).toBe("true");
    expect(returnButton.className).toContain("border-tenant-primary");

    const input = screen.getByLabelText("Số lượng trả Áo (Đỏ / M)") as HTMLInputElement;
    const decrease = screen.getByRole("button", {
      name: "Giảm số lượng trả Áo (Đỏ / M)",
    });
    const increase = screen.getByRole("button", {
      name: "Tăng số lượng trả Áo (Đỏ / M)",
    });
    expect(screen.getByText("Số lượng trả")).toBeTruthy();
    expect(screen.getByText("Tối đa 1")).toBeTruthy();
    expect(input.value).toBe("0");
    expect(decrease.hasAttribute("disabled")).toBe(true);
    expect(increase.hasAttribute("disabled")).toBe(false);

    fireEvent.click(increase);
    expect(input.value).toBe("1");
    expect(increase.hasAttribute("disabled")).toBe(true);
    expect(decrease.hasAttribute("disabled")).toBe(false);

    fireEvent.click(decrease);
    expect(input.value).toBe("0");
    expect(decrease.hasAttribute("disabled")).toBe(true);

    fireEvent.change(input, { target: { value: "1" } });
    expect(input.value).toBe("1");
  });
  it("keeps action buttons in one wrapping flex row and the buy-again note last", async () => {
    mockQueries({ ...baseActions, can_cancel: false });
    renderDetail();
    const returnButton = await screen.findByRole("button", {
      name: "Yêu cầu trả hàng",
    });
    const buyAgain = screen.getByRole("button", { name: "Mua lại" });
    const refundButton = screen.getByRole("button", {
      name: "Yêu cầu hoàn tiền",
    });
    const actionRow = buyAgain.parentElement?.parentElement;
    expect(actionRow?.className).toContain("sm:flex");
    expect(actionRow?.className).toContain("sm:flex-wrap");
    expect(buyAgain.parentElement?.className).toContain("contents");
    const note = screen.getByText(/Giá và tồn kho hiện tại/);
    expect(note.className).toContain("order-last");
    expect(note.className).toContain("sm:basis-full");
    for (const button of [buyAgain, returnButton, refundButton]) {
      expect(button.className).toContain("min-h-11");
      expect(button.className).toContain("whitespace-nowrap");
    }
  });
});
