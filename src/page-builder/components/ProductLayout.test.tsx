import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { QueryWrapper } from "@/test-utils";
import { ProductLayoutProvider } from "@/page-builder/product/product-context";
import ProductHeading from "./ProductHeading";
import ProductPrice from "./ProductPrice";
import ProductVariants from "./ProductVariants";
import ProductPurchase from "./ProductPurchase";

const { apiGet, addMock, buyNowMock, pushMock } = vi.hoisted(() => ({
  apiGet: vi.fn(),
  addMock: vi.fn(async () => undefined),
  buyNowMock: vi.fn(() => "buy-session"),
  pushMock: vi.fn(),
}));

vi.mock("@/lib/api", () => ({ default: { get: apiGet } }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: pushMock }),
  usePathname: () => "/lshop/products/1",
}));
vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));
vi.mock("@/lib/queries", () => ({
  useAddCartItemMutation: () => ({ isPending: false, mutateAsync: addMock }),
  useBuyNowCheckout: () => buyNowMock,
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
    apiGet.mockImplementation(async (url: string) => {
      if (url === "/products/1") {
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
});
