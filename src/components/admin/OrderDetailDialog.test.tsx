import { cleanup, fireEvent, render, screen } from "@testing-library/react";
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

const renderDialog = (order: Partial<OrderItem> = {}) => {
  const onUpdateStatus = vi.fn();
  const onClose = vi.fn();
  const { container } = render(
    <OrderDetailDialog
      order={{ ...baseOrder, ...order }}
      isUpdating={false}
      onClose={onClose}
      onUpdateStatus={onUpdateStatus}
    />,
  );
  return { onUpdateStatus, onClose, container };
};

afterEach(() => cleanup());

describe("OrderDetailDialog status actions", () => {
  it("sends exactly one status axis per action", () => {
    const { onUpdateStatus } = renderDialog();

    fireEvent.click(screen.getByRole("button", { name: "Xác nhận đơn" }));
    expect(onUpdateStatus).toHaveBeenLastCalledWith(11, { status: "confirmed" });

    fireEvent.click(screen.getByRole("button", { name: "Xác nhận đã thanh toán" }));
    expect(onUpdateStatus).toHaveBeenLastCalledWith(11, { financial_status: "paid" });

    fireEvent.click(screen.getByRole("button", { name: "Bắt đầu giao hàng" }));
    expect(onUpdateStatus).toHaveBeenLastCalledWith(11, {
      fulfillment_status: "fulfilled",
    });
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
    renderDialog({ status: "cancelled", financial_status: "paid" });

    expect(screen.queryByRole("button", { name: "Bắt đầu giao hàng" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Xác nhận đã thanh toán" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Xác nhận đơn" })).toBeNull();
    // A cancelled order may still need its money refunded.
    expect(screen.getByRole("button", { name: "Hoàn tiền" })).toBeTruthy();
  });

  it("closes when the area behind the modal is pressed, not from inside it", () => {
    const { onClose, container } = renderDialog();

    fireEvent.mouseDown(screen.getByText("Người Nhận Hàng"));
    expect(onClose).not.toHaveBeenCalled();

    fireEvent.mouseDown(container.firstElementChild as Element);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("shows the three status axes side by side", () => {
    renderDialog({ status: "confirmed", financial_status: "paid", fulfillment_status: "fulfilled" });

    // The order badge appears in the header and again in the status rows.
    expect(screen.getAllByText("Đã xác nhận").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Đã thanh toán").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Đang giao").length).toBeGreaterThan(0);
  });
});
