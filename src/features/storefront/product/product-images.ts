export type ProductImageEntry = {
  variant_id?: number | null;
  media?: { url?: string | null } | null;
};

export type ProductImageSource = {
  thumbnail?: ProductImageEntry | null;
  images?: ProductImageEntry[] | null;
};

export const EMPTY_PRODUCT_IMAGE_TEXT = "Chưa có ảnh sản phẩm";

const normalizeImageUrl = (url: unknown): string | null => {
  if (typeof url !== "string") {
    return null;
  }
  const trimmed = url.trim();
  return trimmed.length > 0 ? trimmed : null;
};

const isGeneralImage = (entry: ProductImageEntry): boolean =>
  entry.variant_id === null || entry.variant_id === undefined;

export function resolveProductImages(
  product: ProductImageSource | null | undefined,
  selectedVariantId: number | null,
): { defaultImage: string | null; galleryUrls: string[]; showGalleryThumbs: boolean } {
  const entries = product
    ? [product.thumbnail, ...(product.images ?? [])].filter(
        (entry): entry is ProductImageEntry => Boolean(entry),
      )
    : [];

  const variantEntries =
    selectedVariantId === null
      ? []
      : entries.filter((entry) => entry.variant_id === selectedVariantId);
  const generalEntries = entries.filter(isGeneralImage);

  const urls: string[] = [];
  const seen = new Set<string>();
  const addEntries = (items: ProductImageEntry[]) => {
    for (const entry of items) {
      const url = normalizeImageUrl(entry.media?.url);
      if (url && !seen.has(url)) {
        seen.add(url);
        urls.push(url);
      }
    }
  };

  addEntries(variantEntries);
  addEntries(generalEntries);

  return {
    defaultImage: urls[0] ?? null,
    galleryUrls: urls,
    showGalleryThumbs: urls.length > 1,
  };
}
