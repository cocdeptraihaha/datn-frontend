import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import OrderDetailHeader from "@/features/admin/orders/OrderDetailHeader";

const order = {
  id: 5, order_number: "ORD-TEST-5", status: "confirmed", financial_status: "paid",
  fulfillment_status: "unfulfilled", payment_method: "banking", grand_total: 200000,
};
const submit = vi.fn();
const refused = vi.fn();

beforeEach(() => { vi.clearAllMocks(); });
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe("merchant VietQR cancellation action", () => {
  it("shows the exact outstanding amount, asks confirmation and only requests cancellation", () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    render(<OrderDetailHeader order={{ ...order, merchant_cancellation: { allowed: true, refund_dong: 150000 } }} allowedActions={["cancel"]} isUpdating={false} onUpdateStatus={submit} onRefused={refused} />);
    expect(screen.getByText(/Không tự chuyển tiền/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Khách từ chối nhận hàng" })).toBeNull();
    const cancel = screen.getByRole("button", { name: "Hủy đơn & lập hoàn tiền" });
    fireEvent.click(cancel);
    expect(confirm.mock.calls[0][0]).toMatch(/150\.000/);
    expect(confirm.mock.calls[0][0]).toMatch(/không tự chuyển tiền/i);
    expect(submit).not.toHaveBeenCalled();
    confirm.mockReturnValue(true);
    fireEvent.click(cancel);
    expect(submit).toHaveBeenCalledTimes(1);
    expect(submit).toHaveBeenCalledWith({ status: "cancelled" });
  });

  it("states the blocker and hides cancel when an existing refund requires resolution", () => {
    render(<OrderDetailHeader order={{ ...order, merchant_cancellation: { allowed: false, refund_dong: 0, reason: "Đơn đang có yêu cầu hoàn tiền chưa hoàn tất." } }} allowedActions={[]} isUpdating={false} onUpdateStatus={submit} />);
    expect(screen.getByText(/Chưa thể hủy đơn: Đơn đang có yêu cầu hoàn tiền/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Hủy đơn/ })).toBeNull();
  });

  it("pending unpaid orders retain ordinary cancellation without a refund claim", () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(true);
    render(<OrderDetailHeader order={{ ...order, financial_status: "pending", merchant_cancellation: { allowed: true, refund_dong: 0 } }} allowedActions={["cancel"]} isUpdating={false} onUpdateStatus={submit} />);
    fireEvent.click(screen.getByRole("button", { name: "Hủy đơn (hoàn tồn kho)" }));
    expect(confirm.mock.calls[0][0]).not.toMatch(/nghĩa vụ hoàn tiền/);
    expect(submit).toHaveBeenCalledWith({ status: "cancelled" });
  });
});
