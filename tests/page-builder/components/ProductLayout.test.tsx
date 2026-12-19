import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { QueryWrapper } from "../../support/test-utils";
import { ProductLayoutProvider } from "@/page-builder/product/product-context";
import ProductHeading from "@/page-builder/components/ProductHeading";
import ProductPrice from "@/page-builder/components/ProductPrice";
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

  it("blocks cart additions and buy-now when the storefront is suspended", async () => {
    tenantInfoMock.mockReturnValue({
      data: { data: { status: "suspended", open_for_sales: false, notice: null } },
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
});
