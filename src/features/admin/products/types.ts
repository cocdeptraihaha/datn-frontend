import type { ProductFormValues } from "@/lib/product-form-schema";

export interface ProductCategory {
  id: number;
  name: string;
}

export interface ProductAttribute {
  id: number;
  name: string;
  code: string;
  values: Array<{ id: number; value: string; label?: string }>;
}

export interface ApiProductImage {
  id: number;
  variant_id?: number | null;
  is_thumbnail?: boolean;
  media?: { url?: string };
}

export interface ProductGalleryImage {
  id: number;
  url: string;
  is_thumbnail: boolean;
  variant_id: number | null;
}

export interface AdminProduct {
  id: number;
  name: string;
  slug: string;
  category_id?: number | null;
  category?: { id: number; name: string } | null;
  brand?: string | null;
  base_price?: string | number | null;
  description?: string | null;
  is_active?: boolean;
  specs?: Record<string, unknown> | null;
  variants?: Array<{
    id: number;
    sku: string;
    price: string | number;
    compare_at_price?: string | number | null;
    stock_quantity?: number;
    attribute_values?: Array<{ id: number }> | null;
  }>;
  images?: ApiProductImage[];
  thumbnail?: { media?: { url?: string } } | null;
}

export const mapProductGallery = (product: {
  images?: ApiProductImage[];
  thumbnail?: { media?: { url?: string } } | null;
}): { images: ProductGalleryImage[] } => {
  const images = (product.images ?? [])
    .map((img) => ({
      id: img.id,
      url: img.media?.url ?? "",
      is_thumbnail: Boolean(img.is_thumbnail),
      variant_id: img.variant_id ?? null,
    }))
    .filter((img) => img.url !== "");

  return {
    images,
  };
};

export const buildProductFormValues = (
  product: AdminProduct,
): ProductFormValues => {
  const specRows =
    product.specs && typeof product.specs === "object"
      ? Object.entries(product.specs).map(([key, value]) => ({
          key,
          value: String(value),
        }))
      : [];

  const variants = (product.variants ?? []).map((variant) => {
    const attributeValuesLoaded = Array.isArray(variant.attribute_values);
    const linkedIds =
      attributeValuesLoaded && variant.attribute_values
        ? variant.attribute_values.map((attribute) => attribute.id)
        : [];

    return {
      id: variant.id,
      sku: variant.sku,
      price: Number(variant.price ?? 0),
      compare_at_price:
        variant.compare_at_price == null
          ? null
          : Number(variant.compare_at_price),
      stock_quantity: Number(variant.stock_quantity ?? 0),
      attribute_value_ids: linkedIds,
      attributeValuesLoaded,
      originalAttributeValueIds: [...linkedIds],
    };
  });

  return {
    name: product.name || "",
    slug: product.slug || "",
    category_id: product.category?.id?.toString() || "",
    brand: product.brand || "",
    base_price: product.base_price == null ? null : Number(product.base_price),
    description: product.description || "",
    is_active: product.is_active ?? true,
    hasVariants:
      variants.length > 0
        ? variants.length > 1 ||
          product.variants?.[0].sku !==
            `${(product.slug || product.name || "PRD").substring(0, 6).toUpperCase()}-DEF`
        : false,
    specs:
      specRows.length > 0
        ? specRows
        : [
            { key: "material", value: "" },
            { key: "origin", value: "" },
          ],
    variants,
  };
};
