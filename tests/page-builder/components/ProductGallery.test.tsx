import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import ProductGallery from "@/page-builder/components/ProductGallery";

const state = vi.hoisted(() => ({ urls: ["/only.jpg"] as string[] }));

vi.mock("@/page-builder/product/product-context", () => ({
  useProductLayoutContext: () => {
    const urls = state.urls;
    return {
      product: {
        id: 1,
        name: "Sản phẩm",
        thumbnail: { media: { url: urls[0] } },
        images: urls.map((url) => ({ media: { url } })),
      },
      loading: false,
      error: false,
      selectedImage: null,
      galleryUrls: urls,
      showGalleryThumbs: true,
      selectImage: () => {},
      isAdminPreview: false,
    };
  },
}));

vi.mock("next/image", () => ({
  default: ({ alt }: { alt?: string }) => <span data-testid="mock-image" data-alt={alt} />,
}));

describe("ProductGallery grid layout", () => {
  afterEach(() => {
    cleanup();
    state.urls = ["/only.jpg"];
  });

  it("uses a full-width single-image grid when only one image exists", () => {
    state.urls = ["/only.jpg"];
    const { container } = render(<ProductGallery layout="grid" />);
    const grid = container.querySelector(".grid");

    expect(grid?.className).toContain("grid-cols-1");
    expect(grid?.className).not.toContain("grid-cols-2");
  });

  it("keeps the responsive multi-image grid when multiple images exist", () => {
    state.urls = ["/a.jpg", "/b.jpg"];
    const { container } = render(<ProductGallery layout="grid" />);
    const grid = container.querySelector(".grid");

    expect(grid?.className).toContain("grid-cols-2");
    expect(grid?.className).toContain("sm:grid-cols-3");
    expect(grid?.className).not.toContain("grid-cols-1");
  });

  it("keeps the configured gallery ratio while tightening mobile stacked spacing", () => {
    state.urls = ["/a.jpg", "/b.jpg"];
    const { container } = render(<ProductGallery layout="stacked" aspectRatio="portrait" />);
    const stack = container.querySelector(".space-y-3");

    expect(container.innerHTML).toContain("aspect-[3/4]");
    expect(stack?.className).toContain("max-sm:space-y-2.5");
  });
});
