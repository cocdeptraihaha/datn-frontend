import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { QueryWrapper } from "../../support/test-utils";
import ProductCard, { type ProductData } from "@/components/storefront/ProductCard";

vi.mock("@/lib/api", () => ({ default: { get: vi.fn() } }));

const product: ProductData = {
  id: 1,
  name: "Áo thun cotton dài tay",
  slug: "ao-thun",
  brand: "Nếp Nhà",
  base_price: 250000,
  category: { id: 1, name: "Áo thun", slug: "ao-thun" },
  variants: [
    { id: 1, sku: "AT-S", price: 250000, stock_quantity: 5 },
    { id: 2, sku: "AT-M", price: 260000, stock_quantity: 3 },
  ],
};

describe("ProductCard mobile layout", () => {
  afterEach(() => cleanup());

  it("keeps title and secondary text readable and gives the buy action a full-width touch target", () => {
    render(
      <QueryWrapper>
        <ProductCard product={product} />
      </QueryWrapper>,
    );

    const title = screen.getByRole("heading", { level: 3 });
    expect(title.className).toContain("max-sm:text-base");
    expect(title.className).toContain("line-clamp-2");
    expect(title.className).toContain("break-words");

    const brand = screen.getByText("Nếp Nhà");
    expect(brand.className).toContain("max-sm:text-sm");
    expect(brand.className).toContain("break-words");

    expect(screen.getByText("2 biến thể").className).toContain("max-sm:text-sm");

    const badge = screen.getByText("Áo thun");
    expect(badge.className).toContain("max-sm:text-xs");
    expect(badge.className).toContain("truncate");
    expect(badge.parentElement?.className).toContain("right-3");
    expect(badge.parentElement?.className).toContain("max-sm:right-2");

    const buy = screen.getByRole("link", { name: "Chọn mua Áo thun cotton dài tay" });
    expect(buy.className).toContain("max-sm:h-11");
    expect(buy.className).toContain("max-sm:min-h-11");
    expect(buy.className).toContain("max-sm:w-full");
    expect(buy.className).toContain("max-sm:justify-center");
    expect(buy.parentElement?.className).toContain("max-sm:flex-col");

    const buyLabel = screen.getByText("Chọn mua");
    expect(buyLabel.className).toContain("max-sm:inline");
  });
});
