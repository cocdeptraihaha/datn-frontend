import { describe, expect, it } from "vitest";
import {
  isValidEmail,
  mapCheckoutValidationErrors,
  normalizePhone,
} from "@/lib/form-validation";

describe("isValidEmail", () => {
  it("accepts a well-formed email and rejects malformed input", () => {
    expect(isValidEmail("buyer@example.test")).toBe(true);
    expect(isValidEmail("  buyer@example.test  ")).toBe(true);
    expect(isValidEmail("not-an-email")).toBe(false);
    expect(isValidEmail("")).toBe(false);
  });
});

describe("normalizePhone", () => {
  it("accepts formatted Vietnamese phone numbers and preserves leading zeros", () => {
    expect(normalizePhone("090 123 4567")).toBe("0901234567");
    expect(normalizePhone("090.123.4567")).toBe("0901234567");
    expect(normalizePhone("(090) 123-4567")).toBe("0901234567");
  });

  it("accepts international numbers with a single leading plus", () => {
    expect(normalizePhone("+84 90 123 4567")).toBe("+84901234567");
    expect(normalizePhone("+1 (555) 123-4567")).toBe("+15551234567");
  });

  it("rejects letters, misplaced plus and implausible lengths", () => {
    expect(normalizePhone("090abc1234")).toBeNull();
    expect(normalizePhone("090+1234567")).toBeNull();
    expect(normalizePhone("++84901234567")).toBeNull();
    expect(normalizePhone("1234567")).toBeNull();
    expect(normalizePhone("1234567890123456")).toBeNull();
    expect(normalizePhone("   ")).toBeNull();
  });
});

describe("mapCheckoutValidationErrors", () => {
  it("maps nested Laravel keys to fields and collects the rest", () => {
    const result = mapCheckoutValidationErrors({
      customer_name: ["Tên không hợp lệ."],
      customer_phone: ["Số điện thoại không hợp lệ."],
      "shipping_address.address": ["Thiếu địa chỉ."],
      "shipping_address.ward_code": ["Thiếu phường/xã."],
      session_id: ["Phiên giỏ không hợp lệ."],
    });

    expect(result.fields.name).toBe("Tên không hợp lệ.");
    expect(result.fields.phone).toBe("Số điện thoại không hợp lệ.");
    expect(result.address.street).toBe("Thiếu địa chỉ.");
    expect(result.address.ward).toBe("Thiếu phường/xã.");
    expect(result.unmapped).toEqual(["Phiên giỏ không hợp lệ."]);
  });

  it("takes the first message when several are returned", () => {
    const result = mapCheckoutValidationErrors({
      customer_email: ["Email sai.", "Email quá dài."],
    });
    expect(result.fields.email).toBe("Email sai.");
  });
});
