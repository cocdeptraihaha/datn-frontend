import { describe, expect, it } from "vitest";
import {
  AFTER_SALES_REASONS,
  EVIDENCE_LIMITS,
  afterSalesNextAction,
  buildAfterSalesPayload,
  canCancelAfterSalesStatus,
  canEditBankAccountStatus,
  canUpdateShipmentStatus,
  computeSelectedValue,
  isAfterSalesRefundType,
  lineValueForQuantity,
  validateAfterSales,
  validateEvidenceSelection,
} from "@/features/storefront/after-sales/afterSales";
import {
  afterSalesBlockerMessages,
  type AfterSalesOrderItemOption,
} from "@/lib/afterSalesApi";

const items: AfterSalesOrderItemOption[] = [
  {
    order_item_id: 1,
    product_name: "Áo",
    variant_title: "Đỏ / M",
    purchased_quantity: 2,
    available_quantity: 2,
    line_paid_dong: 200000,
  },
];

const baseValidation = {
  type: "return_refund" as const,
  reasonCode: "defective",
  reasonNote: "",
  items,
  selection: { "1": { selected: true, quantity: 1 } },
  replacements: {},
  amountMode: "computed" as const,
  selectedValueDong: 100000,
  refundableDong: 100000,
  customAmountRaw: "",
  customAmountDong: null,
  bankName: "ACB",
  bankAccountNumber: "1234",
  bankAccountHolder: "NGUYEN VAN A",
  shippingAddress: { street: "1 Lê Lợi", city: "TP.HCM" },
  evidenceError: null,
  confirmed: true,
};

describe("after-sales rules", () => {
  it("defines the approved reason sets per type", () => {
    expect(AFTER_SALES_REASONS.exchange.map((r) => r.code)).toEqual([
      "size_mismatch",
      "wrong_item",
      "defective",
      "other",
    ]);
    expect(AFTER_SALES_REASONS.return_refund.map((r) => r.code)).toEqual([
      "defective",
      "wrong_item",
      "not_as_described",
      "other",
    ]);
    expect(AFTER_SALES_REASONS.refund_only.map((r) => r.code)).toEqual([
      "missing_item",
      "defective",
      "not_as_described",
      "other",
    ]);
  });

  it("matches the approved cancel and bank edit state restrictions", () => {
    expect(canCancelAfterSalesStatus("pending")).toBe(true);
    expect(canCancelAfterSalesStatus("waiting_customer_ship")).toBe(true);
    for (const status of [
      "shipping_back",
      "waiting_inspection",
      "waiting_refund",
      "transferring",
      "waiting_replacement_ship",
      "replacement_shipping",
      "completed",
      "rejected",
      "cancelled",
    ]) {
      expect(canCancelAfterSalesStatus(status)).toBe(false);
    }

    for (const status of [
      "pending",
      "waiting_customer_ship",
      "shipping_back",
      "waiting_inspection",
      "waiting_refund",
    ]) {
      expect(canEditBankAccountStatus(status)).toBe(true);
    }
    for (const status of [
      "transferring",
      "waiting_replacement_ship",
      "replacement_shipping",
      "completed",
      "rejected",
      "cancelled",
    ]) {
      expect(canEditBankAccountStatus(status)).toBe(false);
    }

    expect(canUpdateShipmentStatus("waiting_customer_ship")).toBe(true);
    expect(canUpdateShipmentStatus("shipping_back")).toBe(false);
    expect(canUpdateShipmentStatus("completed")).toBe(false);
  });

  it("only treats return_refund and refund_only as refundable", () => {
    expect(isAfterSalesRefundType("return_refund")).toBe(true);
    expect(isAfterSalesRefundType("refund_only")).toBe(true);
    expect(isAfterSalesRefundType("exchange")).toBe(false);
  });

  it("describes the next step and translates unique eligibility blockers", () => {
    expect(
      afterSalesNextAction({
        id: 1,
        type: "exchange",
        status: "waiting_replacement_ship",
        conversion: {
          status: "pending",
          proposed_amount_dong: 100000,
        },
      }),
    ).toBe("Phản hồi đề nghị chuyển sang trả hàng và hoàn tiền.");
    expect(
      afterSalesNextAction({
        id: 2,
        type: "refund_only",
        status: "waiting_refund",
      }),
    ).toBe("Chờ chủ shop hoàn tiền.");
    expect(
      afterSalesNextAction({ id: 3, type: "refund_only", status: "cancelled" }),
    ).toBe("Yêu cầu đã hủy.");
    expect(
      afterSalesBlockerMessages([
        "order_not_paid",
        "order_not_paid",
        "cancelled_after_delivery",
        "unknown_blocker",
      ]),
    ).toEqual([
      "Đơn hàng chưa được thanh toán.",
      "Đơn hàng đã hủy sau khi giao nên không thể gửi yêu cầu đổi trả / hoàn tiền.",
    ]);
  });

  it("computes line value with floor rounding against purchased quantity", () => {
    const item: AfterSalesOrderItemOption = {
      order_item_id: 1,
      product_name: "Áo",
      purchased_quantity: 3,
      available_quantity: 3,
      line_paid_dong: 100000,
    };
    expect(lineValueForQuantity(item, 0)).toBe(0);
    expect(lineValueForQuantity(item, 1)).toBe(33333);
    expect(lineValueForQuantity(item, 2)).toBe(66666);
    expect(lineValueForQuantity(item, 3)).toBe(100000);
    expect(
      computeSelectedValue(items, { "1": { selected: true, quantity: 1 } }),
    ).toBe(100000);
    expect(
      computeSelectedValue(items, { "1": { selected: false, quantity: 2 } }),
    ).toBe(0);
  });

  it("enforces evidence count, type and size limits", () => {
    const image = (name: string) => new File(["x"], name, { type: "image/png" });
    const oversized = image("big.png");
    Object.defineProperty(oversized, "size", { value: 6 * 1024 * 1024 });
    const video = new File(["x"], "clip.mp4", { type: "video/mp4" });

    expect(validateEvidenceSelection([], null, [], null)).toBeNull();
    expect(
      validateEvidenceSelection(
        Array.from({ length: EVIDENCE_LIMITS.maxImages }, (_, i) =>
          image(`a-${i}.png`),
        ),
        null,
        [image("extra.png")],
        null,
      ),
    ).toContain("tối đa 5 hình ảnh");
    expect(validateEvidenceSelection([], null, [oversized], null)).toContain(
      "vượt quá giới hạn 5.0 MB",
    );
    expect(
      validateEvidenceSelection(
        [],
        null,
        [new File(["x"], "anh.svg", { type: "image/svg+xml" })],
        null,
      ),
    ).toContain("không phải hình ảnh hợp lệ");
    expect(validateEvidenceSelection([], video, [image("ok.png")], null)).toBeNull();
    expect(validateEvidenceSelection([], video, [], video)).toContain(
      "tối đa 1 video",
    );
    expect(
      validateEvidenceSelection(
        [],
        null,
        [],
        new File(["x"], "a.txt", { type: "text/plain" }),
      ),
    ).toContain("không phải video hợp lệ");
  });

  it("validates required fields, quantities and refund bounds", () => {
    expect(validateAfterSales(baseValidation).valid).toBe(true);

    expect(
      validateAfterSales({
        ...baseValidation,
        selection: { "1": { selected: false, quantity: 0 } },
      }).errors.items,
    ).toBe("Chọn ít nhất một sản phẩm để xử lý.");

    expect(
      validateAfterSales({
        ...baseValidation,
        selection: { "1": { selected: true, quantity: 3 } },
      }).errors.items,
    ).toContain("không hợp lệ");

    expect(
      validateAfterSales({
        ...baseValidation,
        reasonCode: "other",
        reasonNote: "  ",
      }).errors.reason,
    ).toBe("Vui lòng nhập lý do khác.");

    expect(
      validateAfterSales({
        ...baseValidation,
        amountMode: "custom",
        customAmountRaw: "150000",
        customAmountDong: 150000,
      }).errors.amount,
    ).toBe("Số tiền hoàn vượt quá mức tối đa cho phép.");

    expect(
      validateAfterSales({
        ...baseValidation,
        amountMode: "custom",
        customAmountRaw: "0",
        customAmountDong: 0,
      }).errors.amount,
    ).toBe("Số tiền hoàn phải lớn hơn 0.");

    expect(
      validateAfterSales({
        ...baseValidation,
        bankAccountNumber: "12",
        bankAccountHolder: "",
        bankName: "",
      }).errors,
    ).toMatchObject({
      bankName: "Vui lòng chọn ngân hàng.",
      bankAccountNumber: "Số tài khoản gồm 4 đến 34 chữ số.",
      bankAccountHolder: "Vui lòng nhập tên chủ tài khoản.",
    });

    expect(
      validateAfterSales({
        ...baseValidation,
        type: "exchange",
        selection: { "1": { selected: true, quantity: 1 } },
        replacements: {},
        shippingAddress: null,
      }).errors,
    ).toMatchObject({
      replacements: expect.stringContaining("Chọn phân loại thay thế"),
      shippingAddress: "Vui lòng chọn địa chỉ nhận hàng.",
    });

    expect(
      validateAfterSales({
        ...baseValidation,
        evidenceError: "Ảnh quá lớn",
        confirmed: false,
      }).errors,
    ).toMatchObject({
      evidence: "Ảnh quá lớn",
      confirmed: "Vui lòng xác nhận thông tin đã cung cấp.",
    });
  });

  it.each(["return_refund", "refund_only"] as const)("permits all-empty bank details for %s without sending any bank fields", type => {
    const input = { ...baseValidation, type, bankName: "", bankAccountNumber: "", bankAccountHolder: "" };
    expect(validateAfterSales(input).valid).toBe(true);
    const payload = buildAfterSalesPayload(input);
    expect(payload).not.toHaveProperty("bank_name");
    expect(payload).not.toHaveProperty("bank_account_number");
    expect(payload).not.toHaveProperty("bank_account_holder");
    expect(payload.amount_mode).toBe("computed");
    expect(validateAfterSales({ ...input, bankName: "Demo Bank" }).valid).toBe(false);
  });

  it("builds refund payloads with amount mode, note and bank fields", () => {
    const computedPayload = buildAfterSalesPayload({
      type: "refund_only",
      reasonCode: "missing_item",
      reasonNote: "",
      items,
      selection: { "1": { selected: true, quantity: 1 } },
      replacements: {},
      amountMode: "computed",
      selectedValueDong: 100000,
      customAmountDong: null,
      bankName: "ACB",
      bankAccountNumber: " 1234 ",
      bankAccountHolder: " NGUYEN VAN A ",
      shippingAddress: null,
      confirmed: true,
    });
    expect(computedPayload).toEqual({
      type: "refund_only",
      reason_code: "missing_item",
      items: [{ order_item_id: 1, quantity: 1 }],
      amount_mode: "computed",
      bank_name: "ACB",
      bank_account_number: "1234",
      bank_account_holder: "NGUYEN VAN A",
      confirmed_responsibility: true,
    });

    const customPayload = buildAfterSalesPayload({
      type: "return_refund",
      reasonCode: "other",
      reasonNote: "Thiếu quà",
      items,
      selection: { "1": { selected: true, quantity: 2 } },
      replacements: {},
      amountMode: "custom",
      selectedValueDong: 200000,
      customAmountDong: 50000,
      bankName: "ACB",
      bankAccountNumber: "1234",
      bankAccountHolder: "NGUYEN VAN A",
      shippingAddress: null,
      confirmed: true,
    });
    expect(customPayload).toMatchObject({
      type: "return_refund",
      reason_code: "other",
      reason_note: "Thiếu quà",
      amount_mode: "custom",
      custom_amount_dong: 50000,
      confirmed_responsibility: true,
    });
  });

  it("builds exchange payload with replacement variant and shipping address, without bank data", () => {
    const exchangePayload = buildAfterSalesPayload({
      type: "exchange",
      reasonCode: "size_mismatch",
      reasonNote: "",
      items,
      selection: { "1": { selected: true, quantity: 1 } },
      replacements: { "1": "99" },
      amountMode: "computed",
      selectedValueDong: 100000,
      customAmountDong: null,
      bankName: "ACB",
      bankAccountNumber: "1234",
      bankAccountHolder: "NGUYEN VAN A",
      shippingAddress: { street: "1 Lê Lợi", city: "TP.HCM", ward: "Bến Thành" },
      confirmed: true,
    });
    expect(exchangePayload).toEqual({
      type: "exchange",
      reason_code: "size_mismatch",
      items: [
        {
          order_item_id: 1,
          quantity: 1,
          replacement_variant_id: "99",
        },
      ],
      shipping_address: {
        street: "1 Lê Lợi",
        city: "TP.HCM",
        ward: "Bến Thành",
      },
      confirmed_responsibility: true,
    });
  });
});
