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

  it("keeps title and secondary text readable, keeps product links and compacts the footer without the buy action", () => {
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

    const variantCount = screen.getByText("2 biến thể");
    expect(variantCount.className).toContain("max-sm:text-sm");

    const badge = screen.getByText("Áo thun");
    expect(badge.className).toContain("max-sm:text-xs");
    expect(badge.className).toContain("truncate");
    expect(badge.parentElement?.className).toContain("right-3");
    expect(badge.parentElement?.className).toContain("max-sm:right-2");

    const links = screen.getAllByRole("link");
    expect(links).toHaveLength(2);
    for (const link of links) {
      expect(link.getAttribute("href")).toBe("/products/ao-thun");
    }
    expect(title.closest("a")?.getAttribute("href")).toBe("/products/ao-thun");

    expect(screen.queryByRole("link", { name: /Chọn mua/ })).toBeNull();
    expect(screen.queryByText("Chọn mua")).toBeNull();

    const price = screen.getByText(/250\.000/);
    const footer = price.parentElement;
    expect(footer?.className).toContain("mt-auto");
    expect(footer?.className).toContain("pt-2");
    expect(footer?.className).not.toContain("pt-4");
    expect(footer?.className).not.toContain("max-sm:pt-3");
    expect(footer?.className).not.toContain("max-sm:flex-col");
    expect(footer?.className).not.toContain("max-sm:items-stretch");
    expect(footer?.className).not.toContain("max-sm:gap-2");
    expect(footer?.contains(variantCount)).toBe(true);
  });

  it("omits the footer when price is hidden and there is no variant count", () => {
    const { container } = render(
      <QueryWrapper>
        <ProductCard product={{ ...product, variants: [product.variants![0]] }} showPrice={false} />
      </QueryWrapper>,
    );

    expect(screen.queryByText(/250\.000/)).toBeNull();
    expect(screen.queryByText(/biến thể/)).toBeNull();
    expect(container.querySelector(".mt-auto")).toBeNull();
  });

  it("keeps variant count and hides price when price is hidden", () => {
    render(
      <QueryWrapper>
        <ProductCard product={product} showPrice={false} />
      </QueryWrapper>,
    );

    expect(screen.queryByText(/250\.000/)).toBeNull();
    const variantCount = screen.getByText("2 biến thể");
    expect(variantCount.className).toContain("max-sm:text-sm");
    expect(variantCount.parentElement?.className).toContain("mt-auto");
  });
});
