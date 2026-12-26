import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { ProductDetail } from "@/features/storefront/product/types";
import { useProductSelection } from "@/features/storefront/product/use-product-selection";

const product: ProductDetail = {
  id: 1,
  name: "Test phone",
  slug: "test-phone",
  base_price: 1000000,
  thumbnail: { media: { url: "/main.jpg" } },
  images: [{ media: { url: "/gallery.jpg" } }],
  variants: [
    { id: 11, sku: "256-WHITE", price: 1000000, stock_quantity: 10, options_summary: { "Dung lượng": "256 GB", "Màu sắc": "Trắng" } },
    { id: 12, sku: "256-BLACK", price: 1100000, stock_quantity: 10, options_summary: { "Dung lượng": "256 GB", "Màu sắc": "Đen" } },
    { id: 13, sku: "512-WHITE", price: 1200000, stock_quantity: 10, options_summary: { "Dung lượng": "512 GB", "Màu sắc": "Trắng" } },
  ],
};

const skuOnlyProduct: ProductDetail = {
  id: 2,
  name: "Sản phẩm ba SKU",
  slug: "san-pham-ba-sku",
  base_price: 100000,
  thumbnail: { media: { url: "/main.jpg" } },
  images: [
    { variant_id: 21, media: { url: "/sku-a.jpg" } },
    { variant_id: 22, media: { url: "/sku-b.jpg" } },
    { variant_id: 23, media: { url: "/sku-c.jpg" } },
  ],
  variants: [
    { id: 21, sku: "SKU-A", price: 100000, stock_quantity: 1, options_summary: {}, attribute_values: [] },
    { id: 22, sku: "SKU-B", price: 120000, stock_quantity: 5, options_summary: null, attribute_values: [] },
    { id: 23, sku: "SKU-C", price: 150000, stock_quantity: 0, options_summary: {}, attribute_values: [] },
  ],
};

describe("useProductSelection", () => {
  it("starts on the first variant and exposes its option groups", () => {
    const { result } = renderHook(() => useProductSelection(product));

    expect(result.current.selectedVariant?.id).toBe(11);
    expect(result.current.selectedOptions).toEqual({ "Dung lượng": "256 GB", "Màu sắc": "Trắng" });
    expect(Object.keys(result.current.attributeGroups)).toEqual(["Dung lượng", "Màu sắc"]);
    expect(result.current.isOptionAvailable("Dung lượng", "512 GB")).toBe(true);
    expect(result.current.isOptionAvailable("Màu sắc", "Đỏ")).toBe(false);
  });

  it("only keeps combinations that exist in the variant list", () => {
    const { result } = renderHook(() => useProductSelection(product));

    act(() => result.current.handleSelectOption("Màu sắc", "Đen"));

    expect(result.current.selectedVariant?.id).toBe(12);
    expect(result.current.selectedOptions).toEqual({ "Dung lượng": "256 GB", "Màu sắc": "Đen" });
    expect(result.current.isOptionAvailable("Dung lượng", "512 GB")).toBe(true);
    expect(result.current.optionStockState("Dung lượng", "512 GB")).toBe("alternate");
    act(() => result.current.handleSelectOption("Dung lượng", "512 GB"));
    expect(result.current.selectedVariant?.id).toBe(13);
    expect(result.current.selectedOptions).toEqual({ "Dung lượng": "512 GB", "Màu sắc": "Trắng" });
  });

  it("clears the selection so the purchase actions can block", () => {
    const { result } = renderHook(() => useProductSelection(product));

    act(() => result.current.resetSelection());

    expect(result.current.selectedVariant).toBeNull();
    expect(result.current.selectedOptions).toEqual({});
  });

  it("uses a gallery thumbnail only for the selected variant", () => {
    const { result } = renderHook(() => useProductSelection(product));
    const galleryUrl = result.current.galleryUrls[1];

    act(() =>
      result.current.setImageChoice({
        productId: 1,
        variantId: result.current.selectedVariantId,
        url: galleryUrl,
      }),
    );
    expect(result.current.selectedImage).toBe(galleryUrl);

    act(() =>
      result.current.setImageChoice({ productId: 1, variantId: 999, url: galleryUrl }),
    );
    expect(result.current.selectedImage).not.toBe(galleryUrl);
  });

  it("falls back to SKU choices for unconfigured multi-SKU products", () => {
    const skuProduct: ProductDetail = {
      id: 2,
      name: "Áo",
      slug: "ao",
      base_price: 100000,
      thumbnail: { media: { url: "/main.jpg" } },
      images: [
        { variant_id: 31, media: { url: "/variant-31.jpg" } },
        { variant_id: 32, media: { url: "/variant-32.jpg" } },
      ],
      variants: [
        { id: 31, sku: "AO-01", price: 100000, stock_quantity: 5, options_summary: null, attribute_values: [] },
        { id: 32, sku: "AO-02", price: 120000, stock_quantity: 2, options_summary: {}, attribute_values: [] },
        { id: 33, sku: "AO-03", price: 140000, stock_quantity: 0, options_summary: null, attribute_values: [] },
      ],
    };

    const { result } = renderHook(() => useProductSelection(skuProduct));

    expect(result.current.attributeGroups).toEqual({ SKU: ["AO-01", "AO-02", "AO-03"] });
    expect(result.current.selectedVariant?.id).toBe(31);
    expect(result.current.selectedImage).toBe("/variant-31.jpg");
    expect(result.current.isOptionAvailable("SKU", "AO-03")).toBe(false);

    act(() => result.current.handleSelectOption("SKU", "AO-02"));
    expect(result.current.selectedVariant?.id).toBe(32);
    expect(result.current.selectedVariantId).toBe(32);
    expect(result.current.selectedImage).toBe("/variant-32.jpg");

    act(() => result.current.handleSelectOption("SKU", "AO-03"));
    expect(result.current.selectedVariant?.id).toBe(32);
    expect(result.current.selectedImage).toBe("/variant-32.jpg");

    act(() => result.current.resetSelection());
    expect(result.current.selectedVariant).toBeNull();
    expect(result.current.selectedOptions).toEqual({});
  });

  it("derives options and color swatches from attribute_values when options_summary is missing", () => {
    const attributeProduct: ProductDetail = {
      id: 3,
      name: "Áo màu",
      slug: "ao-mau",
      base_price: 100000,
      thumbnail: { media: { url: "/main.jpg" } },
      variants: [
        {
          id: 41,
          sku: "AO-DO-M",
          price: 100000,
          stock_quantity: 4,
          options_summary: null,
          attribute_values: [
            { id: 1, value: "do", label: "Đỏ", color_code: "#ff0000", attribute: { id: 1, name: "Màu sắc", code: "color" } },
            { id: 2, value: "m", label: "M", attribute: { id: 2, name: "Kích cỡ", code: "size" } },
          ],
        },
        {
          id: 42,
          sku: "AO-XANH-M",
          price: 110000,
          stock_quantity: 4,
          options_summary: {},
          attribute_values: [
            { id: 3, value: "xanh", label: "Xanh", color_code: "invalid", attribute: { id: 1, name: "Màu sắc", code: "color" } },
            { id: 4, value: "m", label: "M", attribute: { id: 2, name: "Kích cỡ", code: "size" } },
          ],
        },
      ],
    };

    const { result } = renderHook(() => useProductSelection(attributeProduct));

    expect(result.current.attributeGroups).toEqual({
      "Màu sắc": ["Đỏ", "Xanh"],
      "Kích cỡ": ["M"],
    });
    expect(result.current.optionColors).toEqual({ "Màu sắc": { Đỏ: "#ff0000" } });
    expect(result.current.selectedOptions).toEqual({ "Màu sắc": "Đỏ", "Kích cỡ": "M" });
    expect(result.current.isOptionAvailable("Màu sắc", "Xanh")).toBe(true);

    act(() => result.current.handleSelectOption("Màu sắc", "Xanh"));
    expect(result.current.selectedVariant?.id).toBe(42);
  });

  it("keeps duplicate combinations reachable through SKU choices", () => {
    const duplicateProduct: ProductDetail = {
      id: 4,
      name: "Áo trùng",
      slug: "ao-trung",
      base_price: 100000,
      variants: [
        { id: 51, sku: "AO-DO-M-1", price: 100000, stock_quantity: 2, options_summary: { "Màu sắc": "Đỏ", "Kích cỡ": "M" } },
        { id: 52, sku: "AO-DO-M-2", price: 110000, stock_quantity: 3, options_summary: { "Màu sắc": "Đỏ", "Kích cỡ": "M" } },
        { id: 53, sku: "AO-XANH-M", price: 120000, stock_quantity: 4, options_summary: { "Màu sắc": "Xanh", "Kích cỡ": "M" } },
      ],
    };

    const { result } = renderHook(() => useProductSelection(duplicateProduct));

    expect(result.current.attributeGroups.SKU).toEqual([
      "AO-DO-M-1",
      "AO-DO-M-2",
      "AO-XANH-M",
    ]);

    act(() => result.current.handleSelectOption("SKU", "AO-DO-M-2"));
    expect(result.current.selectedVariant?.id).toBe(52);
    expect(result.current.selectedOptions["Màu sắc"]).toBe("Đỏ");

    act(() => result.current.handleSelectOption("Màu sắc", "Xanh"));
    expect(result.current.selectedVariant?.id).toBe(53);

    act(() => result.current.handleSelectOption("SKU", "AO-DO-M-1"));
    expect(result.current.selectedVariant?.id).toBe(51);
  });

  it("keeps a single unconfigured SKU selected without showing a fallback group", () => {
    const singleProduct: ProductDetail = {
      id: 5,
      name: "Áo đơn",
      slug: "ao-don",
      base_price: 100000,
      variants: [
        { id: 61, sku: "ONLY-ONE", price: 100000, stock_quantity: 1, options_summary: {}, attribute_values: [] },
      ],
    };

    const { result } = renderHook(() => useProductSelection(singleProduct));

    expect(result.current.attributeGroups).toEqual({});
    expect(result.current.selectedVariant?.id).toBe(61);
    expect(result.current.isOptionAvailable("SKU", "ONLY-ONE")).toBe(false);
  });

  it("falls back to SKU selection and variant image when attributes are empty", () => {
    const { result } = renderHook(() => useProductSelection(skuOnlyProduct));

    expect(result.current.selectedVariant?.id).toBe(21);
    expect(result.current.attributeGroups).toEqual({ SKU: ["SKU-A", "SKU-B", "SKU-C"] });
    expect(result.current.selectedOptions).toEqual({ SKU: "SKU-A" });
    expect(result.current.selectedImage).toBe("/sku-a.jpg");

    act(() => result.current.handleSelectOption("SKU", "SKU-B"));

    expect(result.current.selectedVariant?.id).toBe(22);
    expect(result.current.selectedOptions).toEqual({ SKU: "SKU-B" });
    expect(result.current.selectedImage).toBe("/sku-b.jpg");
    expect(result.current.isOptionAvailable("SKU", "SKU-C")).toBe(false);
    expect(result.current.optionStockState("SKU", "SKU-C")).toBe("sold_out");
    act(() => result.current.handleSelectOption("SKU", "SKU-C"));
    expect(result.current.selectedVariant?.id).toBe(22);
    expect(result.current.isOptionAvailable("SKU", "SKU-UNKNOWN")).toBe(false);
  });

  it("prioritizes selected variant images, excludes other SKU images and drops blank duplicates", () => {
    const imageProduct: ProductDetail = {
      ...product,
      id: 6,
      thumbnail: { variant_id: 12, media: { url: "/thumb-12.jpg" } },
      images: [
        { variant_id: 11, media: { url: " /own-11.jpg " } },
        { variant_id: 12, media: { url: "/own-12.jpg" } },
        { variant_id: 11, media: { url: "/own-11.jpg" } },
        { variant_id: null, media: { url: "   " } },
        { variant_id: null, media: { url: "/general.jpg" } },
      ],
    };

    const { result } = renderHook(() => useProductSelection(imageProduct));

    expect(result.current.selectedImage).toBe("/own-11.jpg");
    expect(result.current.galleryUrls).toEqual(["/own-11.jpg", "/general.jpg"]);
    expect(result.current.galleryUrls).not.toContain("/thumb-12.jpg");
    expect(result.current.galleryUrls).not.toContain("/own-12.jpg");
    expect(result.current.showGalleryThumbs).toBe(true);
  });

  it("uses a thumbnail matching the selected variant before variant and general images", () => {
    const imageProduct: ProductDetail = {
      ...product,
      id: 7,
      thumbnail: { variant_id: 11, media: { url: "/thumb-11.jpg" } },
      images: [
        { variant_id: 11, media: { url: "/own-11.jpg" } },
        { variant_id: null, media: { url: "/general.jpg" } },
      ],
    };

    const { result } = renderHook(() => useProductSelection(imageProduct));

    expect(result.current.selectedImage).toBe("/thumb-11.jpg");
    expect(result.current.galleryUrls).toEqual([
      "/thumb-11.jpg",
      "/own-11.jpg",
      "/general.jpg",
    ]);
  });

  it("returns no image instead of an external fallback when relevant images are absent", () => {
    const emptyProduct: ProductDetail = {
      ...product,
      id: 8,
      thumbnail: { variant_id: 12, media: { url: "/other-thumb.jpg" } },
      images: [{ variant_id: 12, media: { url: "/other.jpg" } }],
    };

    const { result } = renderHook(() => useProductSelection(emptyProduct));

    expect(result.current.selectedImage).toBeNull();
    expect(result.current.galleryUrls).toEqual([]);
    expect(result.current.showGalleryThumbs).toBe(false);
  });

  it("keeps manual image selection until the SKU changes or selection resets", () => {
    const switchProduct: ProductDetail = {
      ...product,
      id: 9,
      thumbnail: { media: { url: "/main.jpg" } },
      images: [
        { variant_id: 11, media: { url: "/own-11.jpg" } },
        { variant_id: 12, media: { url: "/own-12.jpg" } },
        { variant_id: null, media: { url: "/gallery.jpg" } },
      ],
    };

    const { result } = renderHook(() => useProductSelection(switchProduct));

    expect(result.current.selectedImage).toBe("/own-11.jpg");

    act(() =>
      result.current.setImageChoice({
        productId: switchProduct.id,
        variantId: 11,
        url: "/gallery.jpg",
      }),
    );
    expect(result.current.selectedImage).toBe("/gallery.jpg");

    act(() => result.current.handleSelectOption("Màu sắc", "Trắng"));
    expect(result.current.selectedVariantId).toBe(11);
    expect(result.current.selectedImage).toBe("/gallery.jpg");

    act(() => result.current.handleSelectOption("Màu sắc", "Đen"));
    expect(result.current.selectedVariantId).toBe(12);
    expect(result.current.selectedImage).toBe("/own-12.jpg");

    act(() =>
      result.current.setImageChoice({
        productId: switchProduct.id,
        variantId: 12,
        url: "/gallery.jpg",
      }),
    );
    expect(result.current.selectedImage).toBe("/gallery.jpg");

    act(() => result.current.resetSelection());
    expect(result.current.selectedVariantId).toBeNull();
    expect(result.current.selectedImage).toBe("/main.jpg");
  });

  it("derives color and size options from attribute values when options summary is empty", () => {
    const valuedProduct: ProductDetail = {
      ...product,
      variants: [
        {
          id: 31,
          sku: "RED-M",
          price: 100000,
          stock_quantity: 2,
          options_summary: {},
          attribute_values: [
            { id: 1, value: "Đỏ", attribute: { id: 1, name: "Màu sắc", code: "color" } },
            { id: 2, value: "M", attribute: { id: 2, name: "Kích thước", code: "size" } },
          ],
        },
        {
          id: 32,
          sku: "BLUE-L",
          price: 130000,
          stock_quantity: 3,
          options_summary: {},
          attribute_values: [
            { id: 3, value: "Xanh", attribute: { id: 1, name: "Màu sắc", code: "color" } },
            { id: 4, value: "L", attribute: { id: 2, name: "Kích thước", code: "size" } },
          ],
        },
      ],
    };

    const { result } = renderHook(() => useProductSelection(valuedProduct));

    expect(result.current.attributeGroups).toEqual({
      "Màu sắc": ["Đỏ", "Xanh"],
      "Kích thước": ["M", "L"],
    });
    expect(result.current.selectedVariant?.id).toBe(31);
    expect(result.current.selectedOptions).toEqual({ "Màu sắc": "Đỏ", "Kích thước": "M" });

    act(() => result.current.resetSelection());
    expect(result.current.selectedVariant).toBeNull();
    act(() => result.current.handleSelectOption("Màu sắc", "Xanh"));
    expect(result.current.selectedVariant).toBeNull();
    act(() => result.current.handleSelectOption("Kích thước", "L"));
    expect(result.current.selectedVariant?.id).toBe(32);
  });
});
