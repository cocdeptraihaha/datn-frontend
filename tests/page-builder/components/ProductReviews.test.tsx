import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import ProductReviews from "@/page-builder/components/ProductReviews";

const state = { isAdminPreview: true };

vi.mock("@/page-builder/product/product-context", () => ({
  useProductLayoutContext: () => ({
    product: { id: 7, name: "Sản phẩm" },
    loading: false,
    error: false,
    isAdminPreview: state.isAdminPreview,
  }),
}));
vi.mock("@/components/storefront/ProductReviews", () => ({
  ProductReviews: ({ enabled, productId }: { enabled?: boolean; productId: number }) => (
    <div data-testid="reviews" data-enabled={String(enabled)} data-product={productId} />
  ),
}));

describe("Puck ProductReviews preview query guard", () => {
  afterEach(() => {
    cleanup();
    state.isAdminPreview = true;
  });

  it("passes enabled=false in admin editor preview and true on storefront", () => {
    const { rerender } = render(<ProductReviews />);
    expect(screen.getByTestId("reviews").getAttribute("data-enabled")).toBe("false");
    expect(screen.getByTestId("reviews").getAttribute("data-product")).toBe("7");

    state.isAdminPreview = false;
    rerender(<ProductReviews />);
    expect(screen.getByTestId("reviews").getAttribute("data-enabled")).toBe("true");
  });
});
