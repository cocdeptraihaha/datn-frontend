import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import ProductCard, { type ProductData } from "@/components/storefront/ProductCard";
import { QueryWrapper } from "../../support/test-utils";

const product: ProductData = { id: 1, name: "Fixture product", slug: "fixture", base_price: 100000 };
const variant = { id: 1, sku: "VAR-A", price: 100000, stock_quantity: 50 };

afterEach(cleanup);

describe("ProductCard stock truth", () => {
  it("does not invent available stock for a product with no active variants", () => {
    const view = render(<ProductCard product={{ ...product, variants: [] }} />, { wrapper: QueryWrapper });
    expect(screen.getByText("Hết hàng")).toBeTruthy();
    view.rerender(<ProductCard product={{ ...product, variants: [{ ...variant, is_active: false }] }} />);
    expect(screen.getByText("Hết hàng")).toBeTruthy();
  });

  it("uses authoritative available over legacy quantity and permits stocked cards", () => {
    const view = render(<ProductCard product={{ ...product, variants: [{ ...variant, available: 0 }] }} />, { wrapper: QueryWrapper });
    expect(screen.getByText("Hết hàng")).toBeTruthy();
    view.rerender(<ProductCard product={{ ...product, variants: [{ ...variant, available: 2 }] }} />);
    expect(screen.queryByText("Hết hàng")).toBeNull();
  });

  it("labels missing stock details unknown rather than assuming stock", () => {
    render(<ProductCard product={product} />, { wrapper: QueryWrapper });
    expect(screen.getByText("Chưa rõ tồn kho")).toBeTruthy();
  });
});
