import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { QueryWrapper } from "../../support/test-utils";
import ProductGallery from "@/page-builder/components/ProductGallery";
import ProductHeading from "@/page-builder/components/ProductHeading";
import ProductPrice from "@/page-builder/components/ProductPrice";
import ProductVariants from "@/page-builder/components/ProductVariants";
import ProductPurchase from "@/page-builder/components/ProductPurchase";
import ProductDescription from "@/page-builder/components/ProductDescription";
import ProductSpecs from "@/page-builder/components/ProductSpecs";
import ProductReviews from "@/page-builder/components/ProductReviews";
import ProductRelated from "@/page-builder/components/ProductRelated";

vi.mock("@/page-builder/product/product-context", () => {
  const variant = {
    id: 11,
    sku: "SP1",
    price: 100000,
    stock_quantity: 5,
    options_summary: { "Màu sắc": "Đen" },
  };
  const product = {
    id: 1,
    name: "Sản phẩm thử",
    slug: "san-pham-thu",
    brand: "Thương hiệu",
    base_price: 100000,
    description: "Mô tả sản phẩm",
    specs: { "Màu sắc": "Đen" },
    category: { id: 2, name: "Danh mục", slug: "danh-muc" },
    thumbnail: { media: { url: "/thumb.jpg" } },
    images: [{ media: { url: "/thumb.jpg" } }],
    variants: [variant],
  };

  return {
    variantStockQuantity: (entry: { stock_quantity?: number }) => entry.stock_quantity ?? 0,
    useProductLayoutContext: () => ({
      mode: "editor",
      isAdminPreview: true,
      product,
      loading: false,
      error: false,
      variants: [variant],
      attributeGroups: { "Màu sắc": ["Đen"] },
      selectedOptions: { "Màu sắc": "Đen" },
      selectedVariant: variant,
      isOptionAvailable: () => true,
      selectOption: () => {},
      clearSelection: () => {},
      quantity: 1,
      setQuantity: () => {},
      selectedImage: null,
      galleryUrls: ["/thumb.jpg"],
      showGalleryThumbs: true,
      selectImage: () => {},
    }),
  };
});

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => "/admin/online-store/pages/product-layout",
}));

vi.mock("next/link", () => ({
  default: ({ children, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement>) => (
    <a {...props}>{children}</a>
  ),
}));

vi.mock("next/image", () => ({
  default: ({ alt }: { alt?: string }) => <span data-testid="mock-image" data-alt={alt} />,
}));

vi.mock("@/lib/api", () => ({
  default: { get: vi.fn(async () => ({ data: { data: [] } })) },
}));

vi.mock("@/lib/query-keys", () => ({
  queryKeys: {
    adminProducts: (params: unknown) => ["admin-products", params],
    products: (params: unknown) => ["products", params],
  }
}));
vi.mock("@/features/cart/queries", () => ({
  useAddCartItemMutation: () => ({ isPending: false, mutateAsync: vi.fn(async () => undefined) }),
  useBuyNowCheckout: () => vi.fn(() => "buy-session")
}));
vi.mock("@/features/catalog/queries", () => ({
  useTenantInfoQuery: () => ({
    data: { data: { status: "active", open_for_sales: true, notice: null } },
  })
}));

vi.mock("@/components/storefront/useStorefrontSuspension", () => ({
  useStorefrontSuspension: () => ({ suspended: false, openForSales: true }),
}));

vi.mock("@/components/storefront/ProductCard", () => ({
  default: () => null,
}));

vi.mock("@/components/storefront/ProductReviews", () => ({
  ProductReviews: () => <div data-testid="reviews" />,
}));

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

const styleProps = {
  spacing: "sm",
  alignment: "center",
  size: "lg",
  color: "primary",
  visibility: { mobile: false, tablet: false, desktop: false },
} as const;

const expectedClasses = [
  "p-3",
  "text-center",
  "text-lg",
  "bg-tenant-primary/10",
  "max-sm:hidden",
  "sm:max-lg:hidden",
  "lg:hidden",
];

describe("product detail blocks apply shared style controls", () => {
  afterEach(() => cleanup());

  it("applies spacing, alignment, size, palette color and visibility on every block", () => {
    const cases: Array<[string, () => React.ReactElement]> = [
      ["ProductGallery", () => <ProductGallery {...styleProps} />],
      ["ProductHeading", () => <ProductHeading {...styleProps} />],
      ["ProductPrice", () => <ProductPrice {...styleProps} />],
      ["ProductVariants", () => <ProductVariants {...styleProps} />],
      ["ProductPurchase", () => <ProductPurchase {...styleProps} />],
      ["ProductDescription", () => <ProductDescription {...styleProps} />],
      ["ProductSpecs", () => <ProductSpecs {...styleProps} />],
      ["ProductReviews", () => <ProductReviews {...styleProps} />],
      ["ProductRelated", () => <ProductRelated {...styleProps} />],
    ];

    for (const [name, element] of cases) {
      const { container, unmount } = render(element(), { wrapper: QueryWrapper });
      const rootClass = container.firstElementChild?.className ?? "";

      for (const expected of expectedClasses) {
        expect(rootClass, `${name} missing ${expected}`).toContain(expected);
      }

      unmount();
    }
  });

  it("renders product blocks with no extra classes when style controls are omitted", () => {
    const cases: Array<[string, () => React.ReactElement]> = [
      ["ProductGallery", () => <ProductGallery />],
      ["ProductHeading", () => <ProductHeading />],
      ["ProductPrice", () => <ProductPrice />],
      ["ProductVariants", () => <ProductVariants />],
      ["ProductPurchase", () => <ProductPurchase stickyMobile />],
      ["ProductDescription", () => <ProductDescription />],
      ["ProductSpecs", () => <ProductSpecs />],
      ["ProductReviews", () => <ProductReviews />],
      ["ProductRelated", () => <ProductRelated />],
    ];

    for (const [name, element] of cases) {
      const { container, unmount } = render(element(), { wrapper: QueryWrapper });
      const rootClass = container.firstElementChild?.className ?? "";

      expect(rootClass, name).not.toContain("p-3");
      expect(rootClass, name).not.toContain("text-center");
      expect(rootClass, name).not.toContain("bg-tenant-primary/10");
      expect(rootClass, name).not.toContain("max-sm:hidden");

      if (name === "ProductPurchase") {
        expect(rootClass).toContain("sticky");
      }

      unmount();
    }
  });

  it("applies mobile typography and touch target classes to product controls", () => {
    const heading = render(<ProductHeading />, { wrapper: QueryWrapper });
    const title = heading.getByRole("heading", { level: 1 });
    expect(title.className).toContain("text-2xl");
    expect(title.className).toContain("max-sm:break-words");
    expect(heading.getByText("Danh mục").className).toContain("max-sm:min-h-11");
    heading.unmount();

    const price = render(<ProductPrice />, { wrapper: QueryWrapper });
    const priceValue = price.getByText(/100\.000/);
    expect(priceValue.className).toContain("text-3xl");
    expect(priceValue.className).toContain("max-sm:leading-tight");
    price.unmount();

    const variants = render(<ProductVariants />, { wrapper: QueryWrapper });
    const option = variants.getByRole("button", { name: "Đen" });
    expect(option.className).toContain("max-sm:min-h-12");
    expect(option.className).toContain("max-sm:min-w-12");
    expect(option.className).toContain("max-sm:text-base");
    expect(variants.getByRole("button", { name: "Bỏ lựa chọn" }).className).toContain("max-sm:min-h-11");
    variants.unmount();

    const purchase = render(<ProductPurchase />, { wrapper: QueryWrapper });
    const addButton = purchase.getByRole("button", { name: /Thêm vào giỏ/ });
    expect(addButton.className).toContain("max-sm:min-h-14");
    expect(addButton.className).toContain("max-sm:text-base");
    const decrease = purchase.getByLabelText("Giảm số lượng");
    expect(decrease.className).toContain("max-sm:h-12");
    expect(decrease.className).toContain("max-sm:w-12");
    purchase.unmount();
  });
});
