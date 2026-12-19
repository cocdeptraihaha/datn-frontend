import { describe, expect, it } from "vitest";
import { formatMoney } from "@/lib/format";
import {
  differenceText,
  parseOrderIds,
  settlementStatusLabel,
  validateCodSettlementInput,
} from "@/features/admin/payments/cod/cod-settlement-utils";

describe("COD settlement utilities", () => {
  it("parses unique positive order ids and reports invalid tokens", () => {
    expect(parseOrderIds("12, 15 12 abc 0 -1 1.5")).toEqual({
      ids: [12, 15],
      invalid: ["abc", "0", "-1", "1.5"],
    });
    expect(parseOrderIds("   ")).toEqual({ ids: [], invalid: [] });
    expect(parseOrderIds("99999999999999999999")).toEqual({
      ids: [],
      invalid: ["99999999999999999999"],
    });
  });

  it("validates required order ids, received amount and reference", () => {
    expect(validateCodSettlementInput("", "", "")).toMatchObject({
      ids: [],
      received: null,
      errors: {
        order_ids: "Vui lòng chọn hoặc nhập ít nhất một đơn COD.",
        received_amount: "Số tiền thực nhận phải là số nguyên VND không âm.",
        reference: "Vui lòng nhập mã chứng từ đối soát.",
      },
    });

    expect(validateCodSettlementInput("abc", "abc", "BANK-9").errors).toEqual({
      order_ids: "Mã đơn phải là số nguyên dương, cách nhau bởi dấu phẩy.",
      received_amount: "Số tiền thực nhận phải là số nguyên VND không âm.",
    });

    expect(validateCodSettlementInput("12, 15", "300.000", "BANK-9")).toEqual({
      errors: {},
      ids: [12, 15],
      received: 300000,
    });
  });

  it("formats differences and settlement labels", () => {
    expect(differenceText(0)).toBe("Khớp");
    expect(differenceText(-50000)).toBe(`−${formatMoney(50000)}`);
    expect(differenceText(25000)).toBe(`+${formatMoney(25000)}`);
    expect(settlementStatusLabel("matched")).toBe("Khớp");
    expect(settlementStatusLabel("discrepancy")).toBe("Có chênh lệch");
  });
});
