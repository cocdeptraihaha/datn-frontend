export interface HeaderSearchProduct {
  id: number;
  name: string;
  slug?: string;
  brand?: string | null;
  base_price: string | number;
  category?: { id: number; name: string; slug: string } | null;
  thumbnail?: { media?: { url?: string } } | null;
  images?: Array<{ media?: { url?: string } }>;
  variants?: Array<{
    price?: string | number;
    stock_quantity?: number;
    available?: number;
  }>;
}

export const formatHeaderSearchPrice = new Intl.NumberFormat("vi-VN", {
  style: "currency",
  currency: "VND",
}).format;

export const headerSearchProductImageUrl = (product: HeaderSearchProduct): string | null =>
  product.thumbnail?.media?.url || product.images?.[0]?.media?.url || null;

export const headerSearchProductPrice = (product: HeaderSearchProduct): number => {
  const prices = (product.variants ?? [])
    .map((variant) => Number(variant.price))
    .filter((price) => Number.isFinite(price));

  return prices.length > 0 ? Math.min(...prices) : Number(product.base_price);
};

export const headerSearchProductAvailability = (
  product: HeaderSearchProduct,
): "in" | "out" | null => {
  if (!product.variants || product.variants.length === 0) return null;

  const supportsStock = product.variants.some(
    (variant) =>
      typeof variant.available === "number" || typeof variant.stock_quantity === "number",
  );
  if (!supportsStock) return null;

  const total = product.variants.reduce(
    (sum, variant) => sum + Number(variant.available ?? variant.stock_quantity ?? 0),
    0,
  );

  return total > 0 ? "in" : "out";
};
