import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import OrderDetailDialog, { type OrderItem } from "@/components/admin/OrderDetailDialog";

const baseOrder: OrderItem = {
  id: 11,
  order_number: "ORD-TEST-1",
  customer_name: "Nguyễn Văn A",
  customer_phone: "0909123456",
  status: "open",
  financial_status: "pending",
  fulfillment_status: "unfulfilled",
  payment_method: "cod",
  subtotal: 360000,
  discount_total: 0,
  shipping_total: 0,
  grand_total: 360000,
  created_at: "2026-11-26T08:00:00Z",
  allowed_actions: [
    "confirm",
    "complete",
    "cancel",
    "dispatch",
    "mark_delivered",
    "record_cod_collection",
    "record_cod_remittance",
  ],
  shipping_address: { address: "12 Đường Test", city: "TP.HCM" },
  items: [
    {
      id: 1,
      product_name: "Quần nam",
      sku: "SKU-1",
      price: 180000,
      quantity: 2,
      total: 360000,
    },
  ],
};

const renderDialog = (order: Partial<OrderItem> = {}, handlers: {
  onCodCollect?: (id: number, reference: string | null, amountDong: number) => void | Promise<void>;
  onCodRemit?: (id: number, reference: string | null, amountDong: number) => void | Promise<void>;
} = {}) => {
  const onUpdateStatus = vi.fn();
  const onClose = vi.fn();
  const { container } = render(
    <OrderDetailDialog
      order={{ ...baseOrder, ...order }}
      isUpdating={false}
      onClose={onClose}
      onUpdateStatus={onUpdateStatus}
      onCodCollect={handlers.onCodCollect}
      onCodRemit={handlers.onCodRemit}
    />,
  );
  return { onUpdateStatus, onClose, container };
};

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("OrderDetailDialog status actions", () => {
  it("sends exactly one status axis per action and COD money is evidence-backed", async () => {
    const onCodCollect = vi.fn().mockResolvedValue(undefined);
    const { onUpdateStatus } = renderDialog({}, { onCodCollect });

    fireEvent.click(screen.getByRole("button", { name: "Xác nhận đơn" }));
    expect(onUpdateStatus).toHaveBeenLastCalledWith(11, { status: "confirmed" });

    expect(screen.queryByRole("button", { name: "Xác nhận đã thanh toán" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Đã thu tiền từ khách" }));

    const dialog = await screen.findByRole("dialog");
    expect((within(dialog).getByLabelText("Số tiền khách đã trả (VND)") as HTMLInputElement).value).toBe(
      "360.000",
    );
    fireEvent.change(within(dialog).getByLabelText(/Mã\/biên nhận shipper/), {
      target: { value: "COURIER-1" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Xác nhận" }));

    await waitFor(() =>
      expect(onCodCollect).toHaveBeenCalledWith(11, "COURIER-1", 360000),
    );

    fireEvent.click(screen.getByRole("button", { name: "Bắt đầu giao hàng" }));
    expect(onUpdateStatus).toHaveBeenLastCalledWith(11, {
      fulfillment_status: "fulfilled",
    });
  });

  it("only offers the remittance action once COD money was collected", async () => {
    const onCodRemit = vi.fn().mockResolvedValue(undefined);

    renderDialog(
      {
        allowed_actions: ["record_cod_remittance"],
        cod: {
          collected_at: "2026-11-26T09:00:00Z",
          collected_dong: 360000,
          collection_reference: "COURIER-1",
          remitted_at: null,
          remitted_dong: null,
          remittance_reference: null,
          pending_remittance: true,
        },
      },
      { onCodRemit },
    );

    expect(screen.queryByRole("button", { name: "Đã thu tiền từ khách" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Shop đã nhận tiền" }));

    const dialog = await screen.findByRole("dialog");
    expect((within(dialog).getByLabelText("Số tiền shop đã nhận (VND)") as HTMLInputElement).value).toBe(
      "360.000",
    );
    fireEvent.change(within(dialog).getByLabelText(/Mã chứng từ shop/), {
      target: { value: "BANK-1" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Xác nhận" }));

    await waitFor(() =>
      expect(onCodRemit).toHaveBeenCalledWith(11, "BANK-1", 360000),
    );
    expect(screen.getByTestId("cod-evidence")).toBeTruthy();
  });

  it("cancelling the COD dialog never posts a monetary event", async () => {
    const onCodCollect = vi.fn().mockResolvedValue(undefined);

    renderDialog({}, { onCodCollect });

    fireEvent.click(screen.getByRole("button", { name: "Đã thu tiền từ khách" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Hủy" }));

    expect(onCodCollect).not.toHaveBeenCalled();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("rejects a malformed amount inline without posting", async () => {
    const onCodCollect = vi.fn().mockResolvedValue(undefined);

    renderDialog({}, { onCodCollect });

    fireEvent.click(screen.getByRole("button", { name: "Đã thu tiền từ khách" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText("Số tiền khách đã trả (VND)"), {
      target: { value: "abc" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Xác nhận" }));

    expect(
      await within(dialog).findByText(/Số tiền phải là số nguyên VND không âm/),
    ).toBeTruthy();
    expect(onCodCollect).not.toHaveBeenCalled();
  });

  it("keeps the dialog open and shows the server 422 on the field", async () => {
    const onCodCollect = vi.fn().mockRejectedValue({
      response: { status: 422, data: { message: "Invalid", errors: { amount_dong: ["Số tiền vượt quá giới hạn."] } } },
    });

    renderDialog({}, { onCodCollect });

    fireEvent.click(screen.getByRole("button", { name: "Đã thu tiền từ khách" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Xác nhận" }));

    expect(await within(dialog).findByText("Số tiền vượt quá giới hạn.")).toBeTruthy();
    expect(screen.getByRole("dialog")).toBeTruthy();
  });

  it("advances shipping from fulfilled to delivered without touching payment", () => {
    const { onUpdateStatus } = renderDialog({
      status: "confirmed",
      financial_status: "paid",
      fulfillment_status: "fulfilled",
    });

    fireEvent.click(screen.getByRole("button", { name: "Xác nhận đã giao" }));
    expect(onUpdateStatus).toHaveBeenLastCalledWith(11, {
      fulfillment_status: "delivered",
    });
    expect(onUpdateStatus).toHaveBeenCalledTimes(1);
  });

  it("hides shipping and payment actions on a cancelled order", () => {
    renderDialog({ status: "cancelled", financial_status: "paid", payment_method: "vnpay" });

    expect(screen.queryByRole("button", { name: "Bắt đầu giao hàng" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Xác nhận đã thanh toán" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Xác nhận đơn" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Đã thu tiền từ khách" })).toBeNull();
    // Refund is intentionally not a button in P2: the server forbids the command.
    expect(screen.queryByRole("button", { name: "Hoàn tiền" })).toBeNull();
  });

  it("closes when the area behind the modal is pressed, not from inside it", () => {
    const { onClose, container } = renderDialog();

    fireEvent.mouseDown(screen.getByText("Khách hàng"));
    expect(onClose).not.toHaveBeenCalled();

    fireEvent.mouseDown(container.firstElementChild as Element);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("renders a clear Vietnamese order hierarchy without duplicate legacy controls", () => {
    renderDialog();

    expect(screen.getByRole("heading", { name: "Đơn hàng ORD-TEST-1" })).toBeTruthy();
    expect(screen.getByText("Sản phẩm")).toBeTruthy();
    expect(screen.getByText("Quần nam")).toBeTruthy();
    expect(screen.getByText("Tổng thanh toán")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Khách hàng" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Địa chỉ giao hàng" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Thanh toán" })).toBeTruthy();
    expect(screen.getAllByRole("button", { name: "Xác nhận đơn" })).toHaveLength(1);
    expect(screen.queryByText(/Người Nhận Hàng/)).toBeNull();
  });

  it("shows the three status axes side by side", () => {
    renderDialog({ status: "confirmed", financial_status: "paid", fulfillment_status: "fulfilled" });

    expect(screen.getAllByText("Đã xác nhận").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Đã thanh toán").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Đang giao").length).toBeGreaterThan(0);
  });
  it("offers no order actions when allowed_actions is missing", () => {
    render(
      <OrderDetailDialog
        order={{ ...baseOrder, allowed_actions: undefined }}
        isUpdating={false}
        onClose={vi.fn()}
        onUpdateStatus={vi.fn()}
        onCodCollect={vi.fn()}
        onCodRemit={vi.fn()}
      />,
    );

    expect(screen.queryByRole("button", { name: "Xác nhận đơn" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Hủy đơn (hoàn tồn kho)" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Đã thu tiền từ khách" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Shop đã nhận tiền" })).toBeNull();
  });

  it("shows saving feedback and disables conflicting actions while pending", () => {
    render(
      <OrderDetailDialog
        order={{
          ...baseOrder,
          allowed_actions: ["confirm", "record_cod_collection", "record_cod_remittance"],
        }}
        isUpdating
        onClose={vi.fn()}
        onUpdateStatus={vi.fn()}
        onCodCollect={vi.fn()}
        onCodRemit={vi.fn()}
      />,
    );

    expect(screen.getByRole("status").textContent).toContain("Đang lưu");
    expect((screen.getByRole("button", { name: "Xác nhận đơn" }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole("button", { name: "Đã thu tiền từ khách" }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole("button", { name: "Shop đã nhận tiền" }) as HTMLButtonElement).disabled).toBe(true);
  });
  it("does not render a fuzzy after-sales search link or standalone return-to-inventory action", () => {
    render(
      <OrderDetailDialog
        order={{ ...baseOrder, allowed_actions: ["return_to_inventory"] }}
        isUpdating={false}
        onClose={vi.fn()}
        onUpdateStatus={vi.fn()}
      />,
    );
    expect(
      screen.queryByRole("link", { name: /Đổi trả \/ Hoàn tiền/ }),
    ).toBeNull();
    expect(screen.queryByRole("link", { name: "Trả hàng về kho" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Trả hàng về kho" })).toBeNull();
  });
});
