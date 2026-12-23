import { describe, expect, it } from "vitest";
import {
  FINANCIAL_STATUS,
  FULFILLMENT_STATUS,
  ORDER_STATUS,
  PAYMENT_METHOD_LABELS,
  statusMeta,
} from "@/lib/orderStatus";

describe("order status metadata", () => {
  it("describes each axis with its own labels", () => {
    expect(ORDER_STATUS.open.label).toBe("Mới tạo");
    expect(ORDER_STATUS.cancelled.label).toBe("Đã hủy");
    expect(FINANCIAL_STATUS.pending.label).toBe("Chờ thanh toán");
    expect(FINANCIAL_STATUS.refunded.label).toBe("Đã hoàn tiền");
    expect(FULFILLMENT_STATUS.fulfilled.label).toBe("Đang giao");
    expect(FULFILLMENT_STATUS.delivered.label).toBe("Đã giao");
  });

  it("falls back to the raw value for unknown statuses", () => {
    expect(statusMeta(ORDER_STATUS, "weird")).toEqual({ label: "weird", tone: "slate" });
  });

  it("maps payment method codes to merchant-facing labels", () => {
    expect(PAYMENT_METHOD_LABELS.cod).toBe("COD");
    expect(PAYMENT_METHOD_LABELS.banking).toBe("VietQR");
  });
});
