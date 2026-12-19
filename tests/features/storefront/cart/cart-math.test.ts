import { describe, expect, it } from "vitest";
import { cartItemCount, cartSubtotal } from "@/features/storefront/cart/cart-math";

const items = [
  { quantity: 2, variant: { price: "120000.00" } },
  { quantity: 1, variant: { price: 50000 } },
];

describe("cart math", () => {
  it("sums quantity across lines", () => {
    expect(cartItemCount(items)).toBe(3);
    expect(cartItemCount([])).toBe(0);
  });

  it("multiplies string or numeric prices by quantity", () => {
    expect(cartSubtotal(items)).toBe(290000);
  });

  it("treats a missing price as zero", () => {
    expect(cartSubtotal([{ quantity: 2, variant: { price: undefined } }])).toBe(0);
  });
});
