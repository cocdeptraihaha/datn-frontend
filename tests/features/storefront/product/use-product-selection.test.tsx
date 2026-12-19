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
    expect(result.current.isOptionAvailable("Dung lượng", "512 GB")).toBe(false);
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
});
