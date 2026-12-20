import { describe, expect, it } from "vitest";
import { resolveProductImages } from "@/features/storefront/product/product-images";

describe("resolveProductImages", () => {
  it("orders selected variant images, general thumbnail, then general images with dedupe and blank filtering", () => {
    const product = {
      thumbnail: { media: { url: "/general-thumb.jpg" } },
      images: [
        { variant_id: 1, media: { url: "  /own-1.jpg  " } },
        { variant_id: 2, media: { url: "/other-sku.jpg" } },
        { variant_id: null, media: { url: "   " } },
        { variant_id: 1, media: { url: "/own-1.jpg" } },
        { variant_id: null, media: { url: "/general-thumb.jpg" } },
        { variant_id: null, media: { url: "/general-1.jpg" } },
      ],
    };

    expect(resolveProductImages(product, 1)).toEqual({
      defaultImage: "/own-1.jpg",
      galleryUrls: ["/own-1.jpg", "/general-thumb.jpg", "/general-1.jpg"],
      showGalleryThumbs: true,
    });
  });

  it("includes a thumbnail matching the selected variant first", () => {
    const product = {
      thumbnail: { variant_id: 1, media: { url: "/own-thumb.jpg" } },
      images: [
        { variant_id: 1, media: { url: "/own-image.jpg" } },
        { variant_id: 2, media: { url: "/other-sku.jpg" } },
      ],
    };

    expect(resolveProductImages(product, 1)).toEqual({
      defaultImage: "/own-thumb.jpg",
      galleryUrls: ["/own-thumb.jpg", "/own-image.jpg"],
      showGalleryThumbs: true,
    });
  });

  it("excludes a thumbnail belonging to another SKU", () => {
    const product = {
      thumbnail: { variant_id: 2, media: { url: "/other-thumb.jpg" } },
      images: [{ variant_id: null, media: { url: "/general.jpg" } }],
    };

    expect(resolveProductImages(product, 1)).toEqual({
      defaultImage: "/general.jpg",
      galleryUrls: ["/general.jpg"],
      showGalleryThumbs: false,
    });
    expect(resolveProductImages(product, 2)).toEqual({
      defaultImage: "/other-thumb.jpg",
      galleryUrls: ["/other-thumb.jpg", "/general.jpg"],
      showGalleryThumbs: true,
    });
  });

  it("returns null with no gallery when no valid relevant image exists", () => {
    const product = {
      thumbnail: { variant_id: 2, media: { url: "/other-thumb.jpg" } },
      images: [
        { variant_id: 2, media: { url: "/other.jpg" } },
        { variant_id: null, media: { url: "  " } },
      ],
    };

    expect(resolveProductImages(product, 1)).toEqual({
      defaultImage: null,
      galleryUrls: [],
      showGalleryThumbs: false,
    });
    expect(resolveProductImages(null, 1)).toEqual({
      defaultImage: null,
      galleryUrls: [],
      showGalleryThumbs: false,
    });
  });

  it("falls back to general images when no variant is selected", () => {
    const product = {
      thumbnail: { media: { url: "/general-thumb.jpg" } },
      images: [
        { variant_id: 1, media: { url: "/own.jpg" } },
        { variant_id: null, media: { url: "/general.jpg" } },
      ],
    };

    expect(resolveProductImages(product, null)).toEqual({
      defaultImage: "/general-thumb.jpg",
      galleryUrls: ["/general-thumb.jpg", "/general.jpg"],
      showGalleryThumbs: true,
    });
  });
});
