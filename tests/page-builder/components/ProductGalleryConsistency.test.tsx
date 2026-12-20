import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { QueryWrapper } from "../../support/test-utils";
import {
  ProductLayoutProvider,
  useProductLayoutContext,
} from "@/page-builder/product/product-context";
import ProductGallery from "@/page-builder/components/ProductGallery";

const { apiGet } = vi.hoisted(() => ({ apiGet: vi.fn() }));

vi.mock("@/lib/api", () => ({ default: { get: apiGet } }));
vi.mock("next/image", () => ({
  default: ({ src, alt }: { src?: string | number | { src?: string }; alt?: string }) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={typeof src === "string" ? src : undefined} alt={alt} />
  ),
}));

type Layout = "carousel" | "grid" | "stacked";

const product = {
  id: 1,
  name: "Sản phẩm",
  slug: "san-pham",
  base_price: 100000,
  thumbnail: { variant_id: 12, media: { url: "/thumb-12.jpg" } },
  images: [
    { variant_id: 11, media: { url: " /own-11.jpg " } },
    { variant_id: 12, media: { url: "/own-12.jpg" } },
    { variant_id: 11, media: { url: "/own-11.jpg" } },
    { variant_id: null, media: { url: "   " } },
    { variant_id: null, media: { url: "/general.jpg" } },
  ],
  variants: [
    {
      id: 11,
      sku: "TRANG",
      price: 100000,
      stock_quantity: 5,
      options_summary: { "Màu sắc": "Trắng" },
    },
    {
      id: 12,
      sku: "DEN",
      price: 120000,
      stock_quantity: 5,
      options_summary: { "Màu sắc": "Đen" },
    },
  ],
};

const emptyProduct = {
  ...product,
  thumbnail: { variant_id: 12, media: { url: "/thumb-12.jpg" } },
  images: [{ variant_id: 12, media: { url: "/own-12.jpg" } }],
};

function SelectionControls() {
  const { selectOption, clearSelection, selectedImage, selectedVariant } =
    useProductLayoutContext();
  return (
    <div>
      <button type="button" onClick={() => selectOption("Màu sắc", "Trắng")}>
        same-sku
      </button>
      <button type="button" onClick={() => selectOption("Màu sắc", "Đen")}>
        other-sku
      </button>
      <button type="button" onClick={clearSelection}>
        reset-sku
      </button>
      <span data-testid="selected-image">{selectedImage ?? "none"}</span>
      <span data-testid="selected-variant">{selectedVariant?.id ?? "none"}</span>
    </div>
  );
}

const renderGallery = (layout: Layout, withControls = false) =>
  render(
    <QueryWrapper>
      <ProductLayoutProvider identifier="1" mode="storefront">
        {withControls ? <SelectionControls /> : null}
        <ProductGallery layout={layout} />
      </ProductLayoutProvider>
    </QueryWrapper>,
  );

const galleryImageSources = () =>
  screen
    .getAllByRole("img", { name: "Sản phẩm" })
    .map((image) => image.getAttribute("src") ?? "");

const findImageButton = (label: string, fragment: string) =>
  screen
    .getAllByRole("button", { name: label })
    .find((button) => button.querySelector(`img[src="${fragment}"]`));

describe("Puck product gallery consistency", () => {
  beforeEach(() => {
    apiGet.mockReset();
    apiGet.mockImplementation(async (url: string) => {
      if (url === "/products/1") {
        return { data: { data: product } };
      }
      throw new Error(`unexpected GET ${url}`);
    });
  });

  afterEach(() => cleanup());

  it.each<Layout>(["carousel", "grid", "stacked"])(
    "renders only selected variant and general images in %s layout",
    async (layout) => {
      renderGallery(layout);
      await waitFor(() => expect(galleryImageSources().length).toBeGreaterThan(0));

      const sources = galleryImageSources();
      expect(sources[0]).toBe("/own-11.jpg");
      expect(sources).toContain("/general.jpg");
      expect(
        sources.some((src) => src.includes("thumb-12") || src.includes("own-12")),
      ).toBe(false);
      expect(sources).not.toContain("   ");
    },
  );

  it.each<Layout>(["carousel", "grid", "stacked"])(
    "shows the exact placeholder in %s layout when no relevant image exists",
    async (layout) => {
      apiGet.mockResolvedValue({ data: { data: emptyProduct } });
      renderGallery(layout);

      expect(await screen.findByText("Chưa có ảnh sản phẩm")).toBeTruthy();
      expect(screen.queryAllByRole("img")).toHaveLength(0);
    },
  );

  it("keeps carousel manual selection until SKU change and resets on clear", async () => {
    renderGallery("carousel", true);
    await waitFor(() =>
      expect(screen.getByTestId("selected-image").textContent).toBe("/own-11.jpg"),
    );

    const mainImage = () => galleryImageSources()[0];
    expect(mainImage()).toBe("/own-11.jpg");

    const generalThumb = findImageButton("Chọn ảnh sản phẩm", "/general.jpg");
    expect(generalThumb).toBeTruthy();
    fireEvent.click(generalThumb as HTMLButtonElement);
    expect(screen.getByTestId("selected-image").textContent).toBe("/general.jpg");
    expect(mainImage()).toBe("/general.jpg");

    fireEvent.click(screen.getByRole("button", { name: "same-sku" }));
    expect(screen.getByTestId("selected-variant").textContent).toBe("11");
    expect(screen.getByTestId("selected-image").textContent).toBe("/general.jpg");

    fireEvent.click(screen.getByRole("button", { name: "other-sku" }));
    expect(screen.getByTestId("selected-variant").textContent).toBe("12");
    expect(screen.getByTestId("selected-image").textContent).toBe("/thumb-12.jpg");
    expect(mainImage()).toBe("/thumb-12.jpg");
    expect(
      galleryImageSources().some((src) => src.includes("own-11")),
    ).toBe(false);

    const own12Thumb = findImageButton("Chọn ảnh sản phẩm", "/own-12.jpg");
    expect(own12Thumb).toBeTruthy();
    fireEvent.click(own12Thumb as HTMLButtonElement);
    expect(mainImage()).toBe("/own-12.jpg");

    fireEvent.click(screen.getByRole("button", { name: "reset-sku" }));
    expect(screen.getByTestId("selected-variant").textContent).toBe("none");
    expect(mainImage()).toBe("/general.jpg");
  });

  it.each<Layout>(["grid", "stacked"])(
    "keeps manual selection in %s layout until SKU change",
    async (layout) => {
      renderGallery(layout, true);
      await waitFor(() =>
        expect(screen.getByTestId("selected-image").textContent).toBe("/own-11.jpg"),
      );

      const generalButton = findImageButton("Xem ảnh sản phẩm", "/general.jpg");
      expect(generalButton).toBeTruthy();
      fireEvent.click(generalButton as HTMLButtonElement);
      expect(screen.getByTestId("selected-image").textContent).toBe("/general.jpg");

      fireEvent.click(screen.getByRole("button", { name: "same-sku" }));
      expect(screen.getByTestId("selected-image").textContent).toBe("/general.jpg");

      fireEvent.click(screen.getByRole("button", { name: "other-sku" }));
      expect(screen.getByTestId("selected-image").textContent).toBe("/thumb-12.jpg");
      expect(
        galleryImageSources().some((src) => src.includes("own-11")),
      ).toBe(false);
    },
  );
});
