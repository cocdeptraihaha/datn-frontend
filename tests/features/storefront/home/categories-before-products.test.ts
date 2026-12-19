import { describe, expect, it } from "vitest";
import type { SitePageData } from "@/page-builder/types";
import { categoriesBeforeProducts } from "@/features/storefront/home/categories-before-products";

type SiteBlock = SitePageData["content"][number];

const block = (type: string, id: string): SiteBlock =>
  ({ type, props: { id } }) as unknown as SiteBlock;

const types = (content: SiteBlock[]) => content.map((item) => item.type);

describe("categoriesBeforeProducts", () => {
  it("moves a category grid ahead of the product grid", () => {
    const content = [
      block("Hero", "hero"),
      block("ProductGrid", "products"),
      block("CategoryGrid", "categories"),
      block("Footer", "footer"),
    ];

    expect(types(categoriesBeforeProducts(content))).toEqual([
      "Hero",
      "CategoryGrid",
      "ProductGrid",
      "Footer",
    ]);
  });

  it("keeps content when the category grid is already first", () => {
    const content = [block("CategoryGrid", "categories"), block("ProductGrid", "products")];

    expect(categoriesBeforeProducts(content)).toBe(content);
    expect(types(categoriesBeforeProducts(content))).toEqual([
      "CategoryGrid",
      "ProductGrid",
    ]);
  });

  it("keeps content when either block is missing", () => {
    const noProduct = [block("CategoryGrid", "categories"), block("Hero", "hero")];
    const noCategory = [block("Hero", "hero"), block("ProductGrid", "products")];

    expect(categoriesBeforeProducts(noProduct)).toBe(noProduct);
    expect(categoriesBeforeProducts(noCategory)).toBe(noCategory);
  });
});
