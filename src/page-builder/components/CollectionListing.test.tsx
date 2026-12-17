import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { QueryWrapper } from "@/test-utils";
import { CollectionLayoutProvider } from "@/page-builder/product/collection-context";
import CollectionListing from "./CollectionListing";

const { apiGet, pathState, pushMock } = vi.hoisted(() => ({
  apiGet: vi.fn(),
  pathState: { path: "/admin/online-store/pages/collection-layout" },
  pushMock: vi.fn(),
}));

vi.mock("@/lib/api", () => ({ default: { get: apiGet } }));
vi.mock("next/navigation", () => ({
  usePathname: () => pathState.path,
  useRouter: () => ({ push: pushMock }),
}));
vi.mock("@/components/storefront/ProductCard", () => ({
  default: ({ product }: { product: { name: string } }) => <div>{product.name}</div>,
}));

describe("CollectionListing", () => {
  beforeEach(() => {
    apiGet.mockReset();
    pathState.path = "/admin/online-store/pages/collection-layout";
    apiGet.mockImplementation(async (url: string, config?: { params?: Record<string, unknown> }) => {
      if (url === "/admin/categories") {
        return { data: { data: [{ id: 1, name: "Áo", slug: "ao" }] } };
      }
      if (url === "/admin/products") {
        const slug = config?.params?.category_slug;
        return {
          data: {
            data: [
              slug === "ao"
                ? { id: 2, name: "Áo thun", slug: "ao-thun", base_price: 100000 }
                : { id: 1, name: "Quần jean", slug: "quan-jean", base_price: 200000 },
            ],
            meta: { current_page: 1, last_page: 2 },
          },
        };
      }
      if (url === "/categories") return { data: { data: [{ id: 1, name: "Áo", slug: "ao" }] } };
      if (url === "/products") return { data: { data: [{ id: 3, name: "Đầm", slug: "dam", base_price: 300000 }] } };
      throw new Error(`unexpected GET ${url}`);
    });
  });

  afterEach(() => cleanup());

  it("renders admin preview filters, sorting and pagination with minimal props", async () => {
    render(
      <QueryWrapper>
        <CollectionLayoutProvider collectionSlug="all" isAdminPreview>
          <CollectionListing showPagination />
        </CollectionLayoutProvider>
      </QueryWrapper>,
    );

    expect(await screen.findByText("Quần jean")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Tất cả sản phẩm" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Trang sau" })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Áo" }));
    await waitFor(() => expect(screen.getByText("Áo thun")).toBeTruthy());
    expect(apiGet).toHaveBeenCalledWith(
      "/admin/products",
      expect.objectContaining({ params: expect.objectContaining({ category_slug: "ao" }) }),
    );

    fireEvent.change(screen.getByRole("combobox"), { target: { value: "price_asc" } });
    await waitFor(() =>
      expect(apiGet).toHaveBeenCalledWith(
        "/admin/products",
        expect.objectContaining({ params: expect.objectContaining({ sort: "price_asc" }) }),
      ),
    );
  });

  it("uses public endpoints on the storefront with the collection slug", async () => {
    pathState.path = "/lshop/collections/ao";
    render(
      <QueryWrapper>
        <CollectionLayoutProvider collectionSlug="ao">
          <CollectionListing />
        </CollectionLayoutProvider>
      </QueryWrapper>,
    );

    expect(await screen.findByText("Đầm")).toBeTruthy();
    expect(apiGet).toHaveBeenCalledWith(
      "/products",
      expect.objectContaining({ params: expect.objectContaining({ category_slug: "ao", per_page: 24 }) }),
    );
  });
});
