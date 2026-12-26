import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { QueryWrapper } from "../../support/test-utils";
import { ProductLayoutProvider, useProductLayoutContext } from "@/page-builder/product/product-context";
import ProductHeading from "@/page-builder/components/ProductHeading";
import ProductPrice from "@/page-builder/components/ProductPrice";
import ProductGallery from "@/page-builder/components/ProductGallery";
import ProductVariants from "@/page-builder/components/ProductVariants";
import ProductPurchase from "@/page-builder/components/ProductPurchase";

const { apiGet, addMock, buyNowMock, pushMock, tenantInfoMock } = vi.hoisted(() => ({
  apiGet: vi.fn(),
  addMock: vi.fn(async () => undefined),
  buyNowMock: vi.fn(() => "buy-session"),
  pushMock: vi.fn(),
  tenantInfoMock: vi.fn(),
}));

vi.mock("@/lib/api", () => ({ default: { get: apiGet } }));
vi.mock("next/image", () => ({
  default: ({ src, alt }: { src?: string | number | { src?: string }; alt?: string }) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={typeof src === "string" ? src : undefined} alt={alt} />
  ),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: pushMock }),
  usePathname: () => "/lshop/products/1",
}));
vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));
vi.mock("@/features/cart/queries", () => ({
  useAddCartItemMutation: () => ({ isPending: false, mutateAsync: addMock }),
  useBuyNowCheckout: () => buyNowMock
}));
vi.mock("@/features/catalog/queries", () => ({
  useTenantInfoQuery: (enabled?: boolean) => tenantInfoMock(enabled)
}));

const product = {
  id: 1,
  name: "Sản phẩm thử",
  slug: "san-pham-thu",
  brand: "Thương hiệu",
  base_price: 1000000,
  category: { id: 2, name: "Điện thoại", slug: "dien-thoai" },
  thumbnail: { media: { url: "http://cdn.test/thumb.jpg" } },
  variants: [
    { id: 11, sku: "TRANG", price: 1000000, stock_quantity: 5, options_summary: { "Màu sắc": "Trắng", "Dung lượng": "256GB" } },
    { id: 12, sku: "DEN", price: 1200000, compare_at_price: 1500000, stock_quantity: 3, options_summary: { "Màu sắc": "Đen", "Dung lượng": "256GB" } },
  ],
};

const skuOnlyProduct = {
  ...product,
  name: "Sản phẩm ba SKU",
  slug: "san-pham-ba-sku",
  thumbnail: null,
  images: [
    { variant_id: 21, media: { url: "http://cdn.test/sku-a.jpg" } },
    { variant_id: 23, media: { url: "http://cdn.test/sku-c.jpg" } },
  ],
  variants: [
    { id: 21, sku: "SKU-A", price: 100000, stock_quantity: 4, options_summary: {}, attribute_values: [] },
    { id: 22, sku: "SKU-B", price: 120000, stock_quantity: 0, options_summary: null, attribute_values: [] },
    { id: 23, sku: "SKU-C", price: 150000, stock_quantity: 7, options_summary: {}, attribute_values: [] },
  ],
};

function SelectionProbe() {
  const { selectedVariant, selectedImage, selectedOptions } = useProductLayoutContext();
  return (
    <div data-testid="selection-probe">
      {JSON.stringify({
        variantId: selectedVariant?.id ?? null,
        sku: selectedVariant?.sku ?? null,
        image: selectedImage,
        options: selectedOptions,
      })}
    </div>
  );
}

describe("Product layout blocks share product data, variants and cart", () => {
  beforeEach(() => {
    apiGet.mockReset();
    addMock.mockClear();
    buyNowMock.mockClear();
    pushMock.mockClear();
    tenantInfoMock.mockReset();
    tenantInfoMock.mockReturnValue({
      data: { data: { status: "active", open_for_sales: true, notice: null } },
    });
    apiGet.mockImplementation(async (url: string) => {
      if (url === "/products/1" || url === "/admin/products/1") {
        return { data: { data: product } };
      }
      throw new Error(`unexpected GET ${url}`);
    });
  });

  afterEach(() => cleanup());

  it("shares the selected variant with price and adds it to the cart", async () => {
    render(
      <QueryWrapper>
        <ProductLayoutProvider identifier="1" mode="storefront">
          <ProductHeading />
          <ProductPrice />
          <ProductVariants />
          <ProductPurchase />
        </ProductLayoutProvider>
      </QueryWrapper>,
    );

    expect(await screen.findByRole("heading", { name: "Sản phẩm thử" })).toBeTruthy();
    expect(screen.getByText(/1\.000\.000/)).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Đen" }));

    await waitFor(() => expect(screen.getByText(/1\.200\.000/)).toBeTruthy());
    expect(screen.getByText("-20%")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /Thêm vào giỏ/ }));

    await waitFor(() =>
      expect(addMock).toHaveBeenCalledWith(
        expect.objectContaining({
          variant_id: 12,
          quantity: 1,
          variant: expect.objectContaining({
            sku: "DEN",
            price: 1200000,
            product: expect.objectContaining({ id: 1, slug: "san-pham-thu" }),
          }),
        }),
      ),
    );
    expect(apiGet).toHaveBeenCalledWith("/products/1");
  });

  it("keeps sold-out dropdown options disabled without appending visible stock text", async () => {
    apiGet.mockImplementation(async (url: string) => {
      if (url === "/products/1") return { data: { data: skuOnlyProduct } };
      throw new Error(`unexpected GET ${url}`);
    });

    render(
      <QueryWrapper>
        <ProductLayoutProvider identifier="1" mode="storefront">
          <ProductVariants selectorStyle="dropdown" />
          <ProductPurchase />
        </ProductLayoutProvider>
      </QueryWrapper>,
    );

    const soldOut = await screen.findByRole("option", { name: /^SKU-B$/ });
    expect(soldOut).toHaveProperty("disabled", true);
    expect(soldOut.title).toBe("Hết hàng");
    expect(soldOut.textContent).toBe("SKU-B");
    expect(await screen.findByRole("button", { name: "Mua ngay" })).toHaveProperty("disabled", false);
  });

  it("falls back to SKU selection when variants have no attributes and keeps variant price, image, stock and cart", async () => {
    apiGet.mockImplementation(async (url: string) => {
      if (url === "/products/1") {
        return { data: { data: skuOnlyProduct } };
      }
      throw new Error(`unexpected GET ${url}`);
    });

    render(
      <QueryWrapper>
        <ProductLayoutProvider identifier="1" mode="storefront">
          <ProductPrice />
          <ProductVariants />
          <ProductPurchase />
          <SelectionProbe />
        </ProductLayoutProvider>
      </QueryWrapper>,
    );

    await screen.findByRole("button", { name: "Thêm vào giỏ" });

    expect(screen.getByRole("button", { name: "SKU-A" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "SKU-C" })).toBeTruthy();
    expect(screen.getByText(/100\.000/)).toBeTruthy();
    expect(JSON.parse(screen.getByTestId("selection-probe").textContent ?? "{}")).toMatchObject({
      variantId: 21,
      sku: "SKU-A",
      image: "http://cdn.test/sku-a.jpg",
    });

    fireEvent.click(screen.getByRole("button", { name: "SKU-C" }));

    await waitFor(() => expect(screen.getByText(/150\.000/)).toBeTruthy());
    expect(JSON.parse(screen.getByTestId("selection-probe").textContent ?? "{}")).toMatchObject({
      variantId: 23,
      sku: "SKU-C",
      image: "http://cdn.test/sku-c.jpg",
    });

    fireEvent.click(screen.getByRole("button", { name: /Thêm vào giỏ/ }));

    await waitFor(() =>
      expect(addMock).toHaveBeenCalledWith(
        expect.objectContaining({
          variant_id: 23,
          variant: expect.objectContaining({
            sku: "SKU-C",
            price: 150000,
            stock_quantity: 7,
          }),
        }),
      ),
    );

    const soldOutSku = screen.getByRole("button", { name: "SKU-B" });
    expect(soldOutSku).toHaveProperty("disabled", true);
    expect(soldOutSku.title).toBe("Hết hàng");
    expect(soldOutSku.textContent?.trim()).toBe("SKU-B");
    expect(soldOutSku.querySelector(".line-through")?.textContent).toBe("SKU-B");
    fireEvent.click(soldOutSku);
    expect(screen.getByRole("button", { name: "SKU-C" }).getAttribute("aria-pressed")).toBe("true");
  });

  it("shows color and size from attribute values when options summary is empty", async () => {
    const valuedProduct = {
      ...product,
      variants: [
        {
          id: 41,
          sku: "DO-M",
          price: 100000,
          stock_quantity: 2,
          options_summary: {},
          attribute_values: [
            { id: 1, value: "Đỏ", attribute: { id: 1, name: "Màu sắc", code: "color" } },
            { id: 2, value: "M", attribute: { id: 2, name: "Kích thước", code: "size" } },
          ],
        },
        {
          id: 42,
          sku: "XANH-L",
          price: 130000,
          stock_quantity: 3,
          options_summary: null,
          attribute_values: [
            { id: 3, value: "Xanh", attribute: { id: 1, name: "Màu sắc", code: "color" } },
            { id: 4, value: "L", attribute: { id: 2, name: "Kích thước", code: "size" } },
          ],
        },
      ],
    };
    apiGet.mockImplementation(async (url: string) => {
      if (url === "/products/1") {
        return { data: { data: valuedProduct } };
      }
      throw new Error(`unexpected GET ${url}`);
    });

    render(
      <QueryWrapper>
        <ProductLayoutProvider identifier="1" mode="storefront">
          <ProductPrice />
          <ProductVariants />
          <ProductPurchase />
        </ProductLayoutProvider>
      </QueryWrapper>,
    );

    await screen.findByRole("button", { name: "Thêm vào giỏ" });

    expect(screen.getByRole("button", { name: "Đỏ" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Xanh" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "M" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "L" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "DO-M" })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Bỏ lựa chọn" }));
    fireEvent.click(screen.getByRole("button", { name: "Xanh" }));
    fireEvent.click(screen.getByRole("button", { name: "L" }));
    await waitFor(() => expect(screen.getByText(/130\.000/)).toBeTruthy());

    fireEvent.click(screen.getByRole("button", { name: /Thêm vào giỏ/ }));
    await waitFor(() =>
      expect(addMock).toHaveBeenCalledWith(
        expect.objectContaining({ variant_id: 42, variant: expect.objectContaining({ sku: "XANH-L" }) }),
      ),
    );
  });

  it.each([["suspended", "tenant_suspended"], ["active", "subscription_required"]])("blocks cart additions and buy-now when storefront status is %s (%s)", async (status, code) => {
    tenantInfoMock.mockReturnValue({
      data: { data: { status, open_for_sales: false, notice: {code, message: "Cửa hàng tạm ngừng nhận đơn mới."} } },
    });

    render(
      <QueryWrapper>
        <ProductLayoutProvider identifier="1" mode="storefront">
          <ProductPurchase />
        </ProductLayoutProvider>
      </QueryWrapper>,
    );

    const addButton = await screen.findByRole("button", { name: /Thêm vào giỏ/ });
    const buyButton = screen.getByRole("button", { name: /Mua ngay/ });
    expect(addButton).toHaveProperty("disabled", true);
    expect(buyButton).toHaveProperty("disabled", true);

    fireEvent.click(addButton);
    fireEvent.click(buyButton);
    expect(addMock).not.toHaveBeenCalled();
    expect(buyNowMock).not.toHaveBeenCalled();
    expect(pushMock).not.toHaveBeenCalled();
  });

  it("disables the storefront tenant query in admin editor preview", async () => {
    render(
      <QueryWrapper>
        <ProductLayoutProvider identifier="1" mode="editor">
          <ProductPurchase />
        </ProductLayoutProvider>
      </QueryWrapper>,
    );

    const addButton = await screen.findByRole("button", { name: /Thêm vào giỏ/ });
    expect(addButton).toHaveProperty("disabled", true);
    expect(tenantInfoMock).toHaveBeenCalledWith(false);
    expect(apiGet).toHaveBeenCalledWith("/admin/products/1");
    expect(apiGet).not.toHaveBeenCalledWith("/products/1");
    expect(addMock).not.toHaveBeenCalled();
  });

  it("applies mobile typography and touch sizing across the shared buy box", async () => {
    render(
      <QueryWrapper>
        <ProductLayoutProvider identifier="1" mode="storefront">
          <ProductHeading />
          <ProductPrice />
          <ProductVariants />
          <ProductPurchase />
        </ProductLayoutProvider>
      </QueryWrapper>,
    );

    const heading = await screen.findByRole("heading", { name: "Sản phẩm thử" });
    expect(heading.className).toContain("text-2xl");
    expect(heading.className).toContain("max-sm:break-words");

    const price = screen.getByText(/1\.000\.000/);
    expect(price.className).toContain("text-3xl");
    expect(price.className).toContain("max-sm:leading-tight");

    const option = screen.getByRole("button", { name: "Đen" });
    expect(option.className).toContain("max-sm:min-h-12");
    expect(option.className).toContain("max-sm:min-w-12");
    expect(option.className).toContain("max-sm:text-base");
    expect(screen.getByRole("button", { name: "Bỏ lựa chọn" }).className).toContain("max-sm:min-h-11");

    const addButton = screen.getByRole("button", { name: /Thêm vào giỏ/ });
    expect(addButton.className).toContain("max-sm:min-h-14");
    expect(addButton.className).toContain("max-sm:text-base");
  });

  it("shares unconfigured SKU selection across heading, price, gallery, variants and purchase", async () => {
    buyNowMock.mockReturnValue("buy-session");
    const skuProduct = {
      id: 1,
      name: "Áo SKU",
      slug: "ao-sku",
      base_price: 100000,
      thumbnail: { media: { url: "/main.jpg" } },
      images: [
        { variant_id: null, media: { url: "/general.jpg" } },
        { variant_id: 32, media: { url: "/variant-32.jpg" } },
        { variant_id: 33, media: { url: "/variant-33.jpg" } },
      ],
      variants: [
        { id: 31, sku: "AO-BLACK", price: 100000, stock_quantity: 5, options_summary: null, attribute_values: [] },
        { id: 32, sku: "AO-WHITE", price: 130000, stock_quantity: 2, options_summary: {}, attribute_values: [] },
        { id: 33, sku: "AO-NAVY", price: 150000, stock_quantity: 0, options_summary: null, attribute_values: [] },
        { id: 34, sku: "AO-GREY", price: 170000, stock_quantity: 3, options_summary: {}, attribute_values: [] },
      ],
    };
    apiGet.mockImplementation(async (url: string) => {
      if (url === "/products/1") {
        return { data: { data: skuProduct } };
      }
      throw new Error(`unexpected GET ${url}`);
    });

    const { container } = render(
      <QueryWrapper>
        <ProductLayoutProvider identifier="1" mode="storefront">
          <ProductHeading showSku />
          <ProductPrice />
          <ProductGallery showThumbnails={false} />
          <ProductVariants />
          <ProductPurchase />
        </ProductLayoutProvider>
      </QueryWrapper>,
    );

    await screen.findByRole("heading", { name: "Áo SKU" });
    expect(screen.getByText(/100\.000/)).toBeTruthy();
    expect(screen.getByText(/Còn hàng \(5 sản phẩm\)/)).toBeTruthy();
    expect(container.querySelector('img[alt="Áo SKU"]')?.getAttribute("src")).toBe("/main.jpg");
    expect(screen.getByRole("button", { name: "AO-BLACK" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "AO-WHITE" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "AO-NAVY" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "AO-GREY" })).toBeTruthy();

    const quantity = screen.getByLabelText("Số lượng") as HTMLInputElement;
    for (let index = 0; index < 4; index += 1) {
      fireEvent.click(screen.getByLabelText("Tăng số lượng"));
    }
    expect(quantity.value).toBe("5");

    fireEvent.click(screen.getByRole("button", { name: "AO-WHITE" }));
    await waitFor(() => expect(screen.getByText(/130\.000/)).toBeTruthy());
    expect(screen.getByText(/Còn hàng \(2 sản phẩm\)/)).toBeTruthy();
    expect(quantity.value).toBe("2");
    expect(container.querySelector('img[alt="Áo SKU"]')?.getAttribute("src")).toBe("/variant-32.jpg");

    fireEvent.click(screen.getByRole("button", { name: /Thêm vào giỏ/ }));
    await waitFor(() =>
      expect(addMock).toHaveBeenCalledWith(
        expect.objectContaining({
          variant_id: 32,
          quantity: 2,
          variant: expect.objectContaining({ sku: "AO-WHITE", price: 130000, stock_quantity: 2 }),
        }),
      ),
    );

    fireEvent.click(screen.getByRole("button", { name: /Mua ngay/ }));
    expect(buyNowMock).toHaveBeenCalledWith(
      expect.objectContaining({ variant_id: 32, quantity: 2 }),
      expect.any(Object),
    );
    expect(pushMock).toHaveBeenCalledWith("/checkout?buy_session=buy-session");

    fireEvent.click(screen.getByRole("button", { name: "AO-GREY" }));
    await waitFor(() =>
      expect(container.querySelector('img[alt="Áo SKU"]')?.getAttribute("src")).toBe("/main.jpg"),
    );

    const navy = screen.getByRole("button", { name: "AO-NAVY" });
    expect(navy).toHaveProperty("disabled", true);
    expect(navy.title).toBe("Hết hàng");
    expect(navy.textContent?.trim()).toBe("AO-NAVY");
    expect(navy.querySelector(".line-through")?.textContent).toBe("AO-NAVY");
    fireEvent.click(navy);
    expect(screen.getByRole("button", { name: "AO-GREY" }).getAttribute("aria-pressed")).toBe("true");
  });

  it("renders color swatches from valid attribute color codes and keeps size choices", async () => {
    const colorProduct = {
      id: 1,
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
          sku: "AO-DO-L",
          price: 110000,
          stock_quantity: 3,
          options_summary: {},
          attribute_values: [
            { id: 3, value: "do", label: "Đỏ", color_code: "#ff0000", attribute: { id: 1, name: "Màu sắc", code: "color" } },
            { id: 4, value: "l", label: "L", attribute: { id: 2, name: "Kích cỡ", code: "size" } },
          ],
        },
        {
          id: 43,
          sku: "AO-XANH-M",
          price: 120000,
          stock_quantity: 2,
          options_summary: {},
          attribute_values: [
            { id: 5, value: "xanh", label: "Xanh", color_code: "not-a-color", attribute: { id: 1, name: "Màu sắc", code: "color" } },
            { id: 6, value: "m", label: "M", attribute: { id: 2, name: "Kích cỡ", code: "size" } },
          ],
        },
      ],
    };
    apiGet.mockImplementation(async (url: string) => {
      if (url === "/products/1") {
        return { data: { data: colorProduct } };
      }
      throw new Error(`unexpected GET ${url}`);
    });

    render(
      <QueryWrapper>
        <ProductLayoutProvider identifier="1" mode="storefront">
          <ProductPrice />
          <ProductVariants />
        </ProductLayoutProvider>
      </QueryWrapper>,
    );

    await screen.findByRole("button", { name: "Đỏ" });
    const redSwatch = screen.getByRole("button", { name: "Đỏ" }).querySelector('span[aria-hidden="true"]');
    expect(redSwatch?.getAttribute("style")).toContain("background-color");
    expect(
      screen.getByRole("button", { name: "Xanh" }).querySelector('span[aria-hidden="true"]'),
    ).toBeNull();
    expect(
      screen.getByRole("button", { name: "M" }).querySelector('span[aria-hidden="true"]'),
    ).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "L" }));
    await waitFor(() => expect(screen.getByText(/110\.000/)).toBeTruthy());

    const blue = screen.getByRole("button", { name: "Xanh" });
    expect(blue).toHaveProperty("disabled", false);
    expect(blue.title).toBe("Có phiên bản khác");
    fireEvent.click(blue);
    expect(screen.getByRole("button", { name: "M" }).getAttribute("aria-pressed")).toBe("true");
  });
});
