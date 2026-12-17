export const PRODUCT_LAYOUT_SLUG = "product-layout";
export const COLLECTION_LAYOUT_SLUG = "collection-layout";

export const productCategoryLayoutSlug = (categoryId: number | string) =>
  `product-layout-category-${categoryId}`;
export const productProductLayoutSlug = (productId: number | string) =>
  `product-layout-product-${productId}`;

export type LayoutSlugInfo = {
  kind: "product-shop" | "product-category" | "product-product" | "collection";
  pageType: "product" | "collection";
  categoryId?: number;
  productId?: number;
};

export const parseLayoutSlug = (slug: string): LayoutSlugInfo | null => {
  if (slug === PRODUCT_LAYOUT_SLUG) {
    return { kind: "product-shop", pageType: "product" };
  }
  if (slug === COLLECTION_LAYOUT_SLUG) {
    return { kind: "collection", pageType: "collection" };
  }

  const categoryMatch = /^product-layout-category-(\d+)$/.exec(slug);
  if (categoryMatch) {
    return {
      kind: "product-category",
      pageType: "product",
      categoryId: Number(categoryMatch[1]),
    };
  }

  const productMatch = /^product-layout-product-(\d+)$/.exec(slug);
  if (productMatch) {
    return {
      kind: "product-product",
      pageType: "product",
      productId: Number(productMatch[1]),
    };
  }

  return null;
};

export const isLayoutSlug = (slug: string): boolean =>
  slug === PRODUCT_LAYOUT_SLUG ||
  slug === COLLECTION_LAYOUT_SLUG ||
  slug.startsWith("product-layout-");
