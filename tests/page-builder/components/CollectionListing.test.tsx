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

const nestedCategories = [
  { id: 1, name: "Áo thường ngày", slug: "ao-thuong-ngay", parent_id: null },
  { id: 2, name: "Áo thun ngắn tay", slug: "ao-thun-ngan-tay", parent_id: 1 },
  { id: 3, name: "Áo thun dài tay", slug: "ao-thun-dai-tay", parent_id: 1 },
  { id: 4, name: "Quần", slug: "quan", parent_id: null },
  { id: 5, name: "Jeans", slug: "jeans", parent_id: 4 },
  { id: 6, name: "Shorts", slug: "shorts", parent_id: 4 },
];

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
    expect(screen.getByRole("button", { name: "Trang 2" }).getAttribute("aria-current")).toBe("page");
    fireEvent.click(screen.getByRole("button", { name: "Trang 1" }));
    expect(pushMock).toHaveBeenLastCalledWith(
      "/lshop/collections/all?search=chao&sort=price_asc",
    );
    fireEvent.click(screen.getByRole("button", { name: "Trang cuối" }));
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

  it("shows only parent categories by default and toggles children without navigating in admin preview", async () => {
    apiGet.mockImplementation(
      async (url: string, config?: { params?: Record<string, unknown> }) => {
        if (url === "/admin/categories") return { data: { data: nestedCategories } };
        if (url === "/admin/products") {
          const slug = config?.params?.category_slug;
          return {
            data: {
              data: [
                {
                  id: 10,
                  name: slug ? `Sản phẩm ${slug}` : "Sản phẩm tất cả",
                  slug: "sp",
                  base_price: 1000,
                },
              ],
              meta: { total: 1, last_page: 1 },
            },
          };
        }
        throw new Error(`unexpected GET ${url}`);
      },
    );

    render(
      <QueryWrapper>
        <CollectionLayoutProvider collectionSlug="all" isAdminPreview>
          <CollectionListing />
        </CollectionLayoutProvider>
      </QueryWrapper>,
    );

    expect(await screen.findByRole("button", { name: "Áo thường ngày" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Quần" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Tất cả sản phẩm" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Tất cả sản phẩm" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Áo thun ngắn tay" })).toBeNull();
    expect(await screen.findByText("Sản phẩm tất cả")).toBeTruthy();

    const expandButton = screen.getByRole("button", {
      name: "Mở rộng danh mục Áo thường ngày",
    });
    expect(expandButton.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(expandButton);

    expect(await screen.findByRole("button", { name: "Áo thun ngắn tay" })).toBeTruthy();
    expect(
      screen
        .getByRole("button", { name: "Thu gọn danh mục Áo thường ngày" })
        .getAttribute("aria-expanded"),
    ).toBe("true");
    expect(
      screen.getByRole("button", { name: "Tất cả sản phẩm" }).getAttribute("aria-current"),
    ).toBe("true");
    expect(pushMock).not.toHaveBeenCalled();
    expect(apiGet).toHaveBeenLastCalledWith(
      "/admin/products",
      expect.objectContaining({
        params: expect.objectContaining({ category_slug: undefined }),
      }),
    );

    fireEvent.click(
      screen.getByRole("button", { name: "Thu gọn danh mục Áo thường ngày" }),
    );
    await waitFor(() =>
      expect(screen.queryByRole("button", { name: "Áo thun ngắn tay" })).toBeNull(),
    );
    expect(pushMock).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Áo thường ngày" }));
    expect(await screen.findByText("Sản phẩm ao-thuong-ngay")).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Áo thường ngày" }).getAttribute("aria-current"),
    ).toBe("true");
    expect(screen.getByRole("heading", { name: "Áo thường ngày" })).toBeTruthy();
    expect(
      await screen.findByRole("button", { name: "Áo thun ngắn tay" }),
    ).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Thu gọn danh mục Áo thường ngày" }),
    ).toBeTruthy();
    expect(apiGet).toHaveBeenCalledWith(
      "/admin/products",
      expect.objectContaining({
        params: expect.objectContaining({ category_slug: "ao-thuong-ngay", page: 1 }),
      }),
    );

    fireEvent.click(screen.getByRole("button", { name: "Áo thun ngắn tay" }));
    expect(await screen.findByText("Sản phẩm ao-thun-ngan-tay")).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Áo thun ngắn tay" }).getAttribute("aria-current"),
    ).toBe("true");
    expect(
      screen.getByRole("button", { name: "Áo thường ngày" }).getAttribute("aria-current"),
    ).toBeNull();
    expect(apiGet).toHaveBeenCalledWith(
      "/admin/products",
      expect.objectContaining({
        params: expect.objectContaining({ category_slug: "ao-thun-ngan-tay", page: 1 }),
      }),
    );
    expect(pushMock).not.toHaveBeenCalled();
  });

  it("auto-expands the ancestor and marks the direct child link current on the storefront", async () => {
    pathState.path = "/lshop/collections/ao-thun-ngan-tay";
    pathState.search = "search=ao&sort=price_desc";
    apiGet.mockImplementation(async (url: string) => {
      if (url === "/categories") return { data: { data: nestedCategories } };
      if (url === "/products") {
        return {
          data: {
            data: [{ id: 20, name: "Sản phẩm con", slug: "ao-thun-ngan-tay", base_price: 1000 }],
            meta: { total: 1, last_page: 1 },
          },
        };
      }
      throw new Error(`unexpected GET ${url}`);
    });

    render(
      <QueryWrapper>
        <CollectionLayoutProvider collectionSlug="ao-thun-ngan-tay">
          <CollectionListing showPagination />
        </CollectionLayoutProvider>
      </QueryWrapper>,
    );

    expect(await screen.findByText("Sản phẩm con")).toBeTruthy();
    const parentLink = await screen.findByRole("link", { name: "Áo thường ngày" });
    expect(parentLink.getAttribute("aria-current")).toBeNull();
    expect(parentLink.getAttribute("href")).toBe(
      "/collections/ao-thuong-ngay?search=ao&sort=price_desc",
    );

    const childLink = screen.getByRole("link", { name: "Áo thun ngắn tay" });
    expect(childLink.getAttribute("aria-current")).toBe("page");
    expect(childLink.getAttribute("href")).toBe(
      "/collections/ao-thun-ngan-tay?search=ao&sort=price_desc",
    );
    expect(screen.getByRole("link", { name: "Áo thun dài tay" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Tất cả sản phẩm" })).toBeTruthy();
    expect(screen.queryByRole("link", { name: "Jeans" })).toBeNull();

    fireEvent.click(
      screen.getByRole("button", { name: "Thu gọn danh mục Áo thường ngày" }),
    );
    await waitFor(() =>
      expect(screen.queryByRole("link", { name: "Áo thun ngắn tay" })).toBeNull(),
    );
    expect(pushMock).not.toHaveBeenCalled();
  });

  it("auto-expands ancestors when navigation changes the active collection", async () => {
    pathState.path = "/lshop/collections/all";
    pathState.search = "";
    apiGet.mockImplementation(
      async (url: string, config?: { params?: Record<string, unknown> }) => {
        if (url === "/categories") return { data: { data: nestedCategories } };
        if (url === "/products") {
          const slug = config?.params?.category_slug;
          return {
            data: {
              data: [
                {
                  id: 30,
                  name: slug ? `Mục ${slug}` : "Mục tất cả",
                  slug: "sp",
                  base_price: 1000,
                },
              ],
              meta: { total: 1, last_page: 1 },
            },
          };
        }
        throw new Error(`unexpected GET ${url}`);
      },
    );

    const { rerender } = render(
      <QueryWrapper>
        <CollectionLayoutProvider collectionSlug="all">
          <CollectionListing />
        </CollectionLayoutProvider>
      </QueryWrapper>,
    );

    expect(await screen.findByRole("link", { name: "Quần" })).toBeTruthy();
    expect(screen.queryByRole("link", { name: "Jeans" })).toBeNull();

    rerender(
      <QueryWrapper>
        <CollectionLayoutProvider collectionSlug="jeans">
          <CollectionListing />
        </CollectionLayoutProvider>
      </QueryWrapper>,
    );

    const jeans = await screen.findByRole("link", { name: "Jeans" });
    expect(jeans.getAttribute("aria-current")).toBe("page");
    expect(screen.getByRole("link", { name: "Shorts" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Quần" }).getAttribute("aria-current")).toBeNull();
    expect(await screen.findByText("Mục jeans")).toBeTruthy();
  });

  it("resets manual expansion overrides when navigating back to an earlier collection", async () => {
    pathState.path = "/lshop/collections/all";
    pathState.search = "";
    apiGet.mockImplementation(
      async (url: string, config?: { params?: Record<string, unknown> }) => {
        if (url === "/categories") return { data: { data: nestedCategories } };
        if (url === "/products") {
          const slug = config?.params?.category_slug;
          return {
            data: {
              data: [
                {
                  id: 31,
                  name: slug ? `Mục ${slug}` : "Mục tất cả",
                  slug: "sp",
                  base_price: 1000,
                },
              ],
              meta: { total: 1, last_page: 1 },
            },
          };
        }
        throw new Error(`unexpected GET ${url}`);
      },
    );

    const renderFor = (slug: string) => (
      <QueryWrapper>
        <CollectionLayoutProvider collectionSlug={slug}>
          <CollectionListing />
        </CollectionLayoutProvider>
      </QueryWrapper>
    );

    const { rerender } = render(renderFor("ao-thun-ngan-tay"));

    expect(await screen.findByRole("link", { name: "Áo thun ngắn tay" })).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", { name: "Thu gọn danh mục Áo thường ngày" }),
    );
    await waitFor(() =>
      expect(screen.queryByRole("link", { name: "Áo thun ngắn tay" })).toBeNull(),
    );

    rerender(renderFor("jeans"));
    expect(await screen.findByRole("link", { name: "Jeans" })).toBeTruthy();
    expect(screen.queryByRole("link", { name: "Áo thun ngắn tay" })).toBeNull();
    expect(screen.getByRole("link", { name: "Shorts" })).toBeTruthy();

    rerender(renderFor("ao-thun-ngan-tay"));
    const restored = await screen.findByRole("link", { name: "Áo thun ngắn tay" });
    expect(restored.getAttribute("aria-current")).toBe("page");
    expect(screen.getByRole("link", { name: "Áo thun dài tay" })).toBeTruthy();
  });

  it("keeps long category labels wrapped and fully readable in preview and storefront navigation", async () => {
    const longCategories = [
      { id: 1, name: "Đồ mặc nhà và vận động", slug: "do-mac-nha", parent_id: null },
      { id: 2, name: "Áo dài tay và giữ nhiệt", slug: "ao-dai-tay", parent_id: 1 },
      { id: 3, name: "Áo thun thường ngày", slug: "ao-thun-thuong-ngay", parent_id: 1 },
    ];
    apiGet.mockImplementation(async (url: string) => {
      if (url === "/admin/categories" || url === "/categories") {
        return { data: { data: longCategories } };
      }
      if (url === "/admin/products" || url === "/products") {
        return {
          data: {
            data: [{ id: 41, name: "Sản phẩm dài", slug: "sp", base_price: 1000 }],
            meta: { total: 1, last_page: 1 },
          },
        };
      }
      throw new Error(`unexpected GET ${url}`);
    });

    const preview = render(
      <QueryWrapper>
        <CollectionLayoutProvider collectionSlug="all" isAdminPreview>
          <CollectionListing />
        </CollectionLayoutProvider>
      </QueryWrapper>,
    );

    fireEvent.click(
      await screen.findByRole("button", {
        name: "Mở rộng danh mục Đồ mặc nhà và vận động",
      }),
    );
    const previewChild = await screen.findByRole("button", {
      name: "Áo dài tay và giữ nhiệt",
    });
    const previewLabel = previewChild.querySelector("span");
    expect(previewLabel?.textContent).toBe("Áo dài tay và giữ nhiệt");
    expect(previewLabel?.className).not.toContain("truncate");
    expect(previewLabel?.className).toContain("break-words");
    preview.unmount();

    pathState.path = "/lshop/collections/all";
    pathState.search = "";
    render(
      <QueryWrapper>
        <CollectionLayoutProvider collectionSlug="all">
          <CollectionListing />
        </CollectionLayoutProvider>
      </QueryWrapper>,
    );

    fireEvent.click(
      await screen.findByRole("button", {
        name: "Mở rộng danh mục Đồ mặc nhà và vận động",
      }),
    );
    const storefrontChild = await screen.findByRole("link", {
      name: "Áo dài tay và giữ nhiệt",
    });
    const storefrontLabel = storefrontChild.querySelector("span");
    expect(storefrontLabel?.textContent).toBe("Áo dài tay và giữ nhiệt");
    expect(storefrontLabel?.className).not.toContain("truncate");
    expect(storefrontLabel?.className).toContain("break-words");
  });
});
