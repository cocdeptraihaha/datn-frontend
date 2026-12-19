import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { QueryWrapper } from "../../support/test-utils";
import { CollectionLayoutProvider } from "@/page-builder/product/collection-context";
import CollectionListing from "@/page-builder/components/CollectionListing";

const { apiGet, pathState, pushMock } = vi.hoisted(() => ({
  apiGet: vi.fn(),
  pathState: { path: "/admin/online-store/pages/collection-layout", search: "" },
  pushMock: vi.fn(),
}));

vi.mock("@/lib/api", () => ({ default: { get: apiGet } }));
vi.mock("next/navigation", () => ({
  usePathname: () => pathState.path,
  useRouter: () => ({ push: pushMock }),
  useSearchParams: () => new URLSearchParams(pathState.search),
}));
vi.mock("@/components/storefront/ProductCard", () => ({
  default: ({ product }: { product: { name: string } }) => <div>{product.name}</div>,
}));

describe("CollectionListing", () => {
  beforeEach(() => {
    apiGet.mockReset();
    pushMock.mockReset();
    pathState.path = "/admin/online-store/pages/collection-layout";
    pathState.search = "";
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
      expect.objectContaining({
        params: expect.objectContaining({ category_slug: "ao", per_page: 24 }),
      }),
    );
  });

  it("drives storefront search results, sort, pagination and category links from the URL", async () => {
    pathState.path = "/lshop/collections/all";
    pathState.search = "search=chao&sort=price_asc&page=2";
    apiGet.mockImplementation(async (url: string) => {
      if (url === "/categories") return { data: { data: [{ id: 1, name: "Áo", slug: "ao" }] } };
      if (url === "/products") {
        return {
          data: {
            data: [{ id: 3, name: "Chảo chống dính", slug: "chao", base_price: 100000 }],
            meta: { total: 25, last_page: 3 },
          },
        };
      }
      throw new Error(`unexpected GET ${url}`);
    });

    render(
      <QueryWrapper>
        <CollectionLayoutProvider collectionSlug="all">
          <CollectionListing />
        </CollectionLayoutProvider>
      </QueryWrapper>,
    );

    expect(await screen.findByText("Chảo chống dính")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Kết quả tìm kiếm" })).toBeTruthy();
    expect(screen.getByText("25 kết quả tìm kiếm cho “chao”")).toBeTruthy();
    expect(apiGet).toHaveBeenCalledWith(
      "/products",
      expect.objectContaining({
        params: expect.objectContaining({ search: "chao", sort: "price_asc", page: 2, per_page: 24 }),
      }),
    );

    const select = screen.getByRole("combobox") as HTMLSelectElement;
    expect(select.value).toBe("price_asc");
    expect(Array.from(select.options).map((option) => option.value)).toEqual([
      "relevance",
      "price_asc",
      "price_desc",
    ]);

    const allLink = screen.getByRole("link", { name: "Tất cả sản phẩm" });
    expect(allLink.getAttribute("href")).toBe("/collections/all?search=chao&sort=price_asc");

    fireEvent.click(screen.getByRole("button", { name: "Trang sau" }));
    expect(pushMock).toHaveBeenLastCalledWith(
      "/lshop/collections/all?search=chao&sort=price_asc&page=3",
    );
  });

  it("defaults storefront search sorting to relevance and pushes price sort to the URL", async () => {
    pathState.path = "/lshop/collections/all";
    pathState.search = "search=tai+nghe";
    apiGet.mockImplementation(async (url: string) => {
      if (url === "/categories") return { data: { data: [] } };
      if (url === "/products") {
        return {
          data: {
            data: [{ id: 4, name: "Tai nghe", slug: "tai-nghe", base_price: 200000 }],
            meta: { total: 1, last_page: 1 },
          },
        };
      }
      throw new Error(`unexpected GET ${url}`);
    });

    render(
      <QueryWrapper>
        <CollectionLayoutProvider collectionSlug="all">
          <CollectionListing />
        </CollectionLayoutProvider>
      </QueryWrapper>,
    );

    expect(await screen.findByText("Tai nghe")).toBeTruthy();
    expect(apiGet).toHaveBeenCalledWith(
      "/products",
      expect.objectContaining({
        params: expect.objectContaining({ search: "tai nghe", sort: "relevance", page: 1 }),
      }),
    );

    const select = screen.getByRole("combobox") as HTMLSelectElement;
    expect(select.value).toBe("relevance");
    fireEvent.change(select, { target: { value: "price_desc" } });
    expect(pushMock).toHaveBeenLastCalledWith(
      "/lshop/collections/all?search=tai+nghe&sort=price_desc",
    );
  });

  it("shows storefront search empty and error states", async () => {
    pathState.path = "/lshop/collections/all";
    pathState.search = "search=khong";
    apiGet.mockImplementation(async (url: string) => {
      if (url === "/categories") return { data: { data: [] } };
      if (url === "/products") {
        return { data: { data: [], meta: { total: 0, last_page: 1 } } };
      }
      throw new Error(`unexpected GET ${url}`);
    });

    const first = render(
      <QueryWrapper>
        <CollectionLayoutProvider collectionSlug="all">
          <CollectionListing />
        </CollectionLayoutProvider>
      </QueryWrapper>,
    );
    expect(await screen.findByText("Không tìm thấy sản phẩm cho “khong”.")).toBeTruthy();
    expect(screen.getByText("Hãy thử từ khóa khác hoặc chọn danh mục khác.")).toBeTruthy();
    first.unmount();

    apiGet.mockImplementation(async (url: string) => {
      if (url === "/categories") return { data: { data: [] } };
      if (url === "/products") throw new Error("network");
      throw new Error(`unexpected GET ${url}`);
    });

    render(
      <QueryWrapper>
        <CollectionLayoutProvider collectionSlug="all">
          <CollectionListing />
        </CollectionLayoutProvider>
      </QueryWrapper>,
    );

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("Không thể tải sản phẩm. Vui lòng thử lại.");
    fireEvent.click(screen.getByRole("button", { name: "Thử lại" }));
    await waitFor(() =>
      expect(apiGet.mock.calls.filter(([url]) => url === "/products").length).toBeGreaterThan(1),
    );
  });
});
