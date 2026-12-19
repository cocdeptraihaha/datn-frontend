import { describe, expect, it } from "vitest";
import { formatCartVariantOptions, readCartErrorMessage } from "@/features/storefront/cart/cart-item";

describe("cart item helpers", () => {
  it("joins variant option entries in display order", () => {
    expect(formatCartVariantOptions({ "Màu": "Đen", "Size": "L" })).toBe("Màu: Đen / Size: L");
    expect(formatCartVariantOptions({})).toBe("");
    expect(formatCartVariantOptions(null)).toBe("");
    expect(formatCartVariantOptions(undefined)).toBe("");
  });

  it("reads the first API error message when present", () => {
    expect(readCartErrorMessage({ response: { data: { message: "Hết hàng" } } })).toBe("Hết hàng");
    expect(readCartErrorMessage(new Error("network"))).toBeUndefined();
    expect(readCartErrorMessage(null)).toBeUndefined();
  });
});
