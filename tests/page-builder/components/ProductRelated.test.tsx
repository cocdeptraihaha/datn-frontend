import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createTestQueryClient, QueryWrapper } from "../../support/test-utils";
import ProductRelated from "@/page-builder/components/ProductRelated";

const { apiGet, contextState, pathState } = vi.hoisted(() => ({
  apiGet: vi.fn(),
  contextState: {
    product: null as Record<string, unknown> | null,
    loading: false,
    error: false,
    isAdminPreview: false,
    identifier: "san-pham-a",
  },
  pathState: { path: "/lshop/products/san-pham-a" },
}));

vi.mock("@/lib/api", () => ({ default: { get: apiGet } }));
vi.mock("next/navigation", () => ({ usePathname: () => pathState.path }));
vi.mock("@/page-builder/product/product-context", () => ({
  useProductLayoutContext: () => ({
    product: contextState.product,
    loading: contextState.loading,
    error: contextState.error,
    isAdminPreview: contextState.isAdminPreview,
    identifier: contextState.identifier,
  }),
}));
vi.mock("@/components/storefront/ProductCard", () => ({
  default: ({ product, showPrice }: { product: { name: string }; showPrice?: boolean }) => (
    <div data-testid="product-card" data-show-price={String(showPrice)}>
      {product.name}
    </div>
  ),
}));

const productA = {
  id: 1,
  name: "Sản phẩm A",
  slug: "san-pham-a",
  base_price: 100000,
  category: { id: 7, name: "Danh mục", slug: "danh-muc" },
};

const productB = {
  id: 2,
  name: "Sản phẩm B",
  slug: "san-pham-b",
  base_price: 200000,
  category: { id: 8, name: "Danh mục khác", slug: "danh-muc-khac" },
};

const relatedItem = (id: number, name: string) => ({
  id,
  name,
  slug: `goi-y-${id}`,
  base_price: 100000,
});

const resetContext = () => {
  contextState.product = productA;
  contextState.loading = false;
  contextState.error = false;
  contextState.isAdminPreview = false;
  contextState.identifier = "san-pham-a";
  pathState.path = "/lshop/products/san-pham-a";
};

describe("ProductRelated", () => {
  beforeEach(() => {
    apiGet.mockReset();
    apiGet.mockResolvedValue({ data: { data: [] } });
    window.localStorage.clear();
    resetContext();
  });

  afterEach(() => cleanup());

  it("loads semantic related products from the public related endpoint without repeats", async () => {
    apiGet.mockResolvedValue({
      data: {
        data: [
          productA,
          relatedItem(2, "Gợi ý 1"),
          relatedItem(2, "Gợi ý 1"),
          relatedItem(3, "Gợi ý 2"),
          relatedItem(4, "Gợi ý 3"),
        ],
      },
    });

    const { container } = render(
      <ProductRelated source="semantic" limit={2} columns={3} showPrice={false} />,
      { wrapper: QueryWrapper },
    );

    await waitFor(() =>
      expect(apiGet).toHaveBeenCalledWith("/products/san-pham-a/related", {
        params: { limit: 2 },
      }),
    );

    const cards = await screen.findAllByTestId("product-card");
    expect(cards.map((card) => card.textContent)).toEqual(["Gợi ý 1", "Gợi ý 2"]);
    expect(cards.every((card) => card.getAttribute("data-show-price") === "false")).toBe(true);

    const grid = cards[0]?.parentElement;
    expect(grid?.className).toContain("sm:grid-cols-3");
    expect(grid?.className).toContain("max-sm:gap-3");
    expect(container.querySelector("h2")?.textContent).toBe("Sản phẩm liên quan");
  });

  it("defaults the semantic limit to 8 and caps it at 24", async () => {
    render(<ProductRelated source="semantic" />, { wrapper: QueryWrapper });
    await waitFor(() =>
      expect(apiGet).toHaveBeenCalledWith("/products/san-pham-a/related", {
        params: { limit: 8 },
      }),
    );

    cleanup();
    apiGet.mockClear();

    render(<ProductRelated source="semantic" limit={99} />, { wrapper: QueryWrapper });
    await waitFor(() =>
      expect(apiGet).toHaveBeenCalledWith("/products/san-pham-a/related", {
        params: { limit: 24 },
      }),
    );
  });

  it("keeps legacy sources and missing-source blocks on the legacy catalog query", async () => {
    apiGet.mockResolvedValue({
      data: { data: [productA, relatedItem(5, "Sản phẩm khác")] },
    });

    render(<ProductRelated />, { wrapper: QueryWrapper });

    await waitFor(() =>
      expect(apiGet).toHaveBeenCalledWith("/products", {
        params: {
          per_page: 9,
          sort: "latest",
          category_slug: "danh-muc",
        },
      }),
    );
    expect(await screen.findByText("Sản phẩm khác")).toBeTruthy();
    expect(screen.queryByText("Sản phẩm A")).toBeNull();
    expect(apiGet).not.toHaveBeenCalledWith(
      expect.stringContaining("/related"),
      expect.anything(),
    );

    cleanup();
    apiGet.mockClear();

    render(<ProductRelated source="category" />, { wrapper: QueryWrapper });
    await waitFor(() =>
      expect(apiGet).toHaveBeenCalledWith("/products", {
        params: {
          per_page: 9,
          sort: "latest",
          category_slug: "danh-muc",
        },
      }),
    );

    cleanup();
    apiGet.mockClear();

    render(<ProductRelated source="latest" />, { wrapper: QueryWrapper });
    await waitFor(() =>
      expect(apiGet).toHaveBeenCalledWith("/products", {
        params: {
          per_page: 9,
          sort: "latest",
          category_slug: undefined,
        },
      }),
    );
  });

  it("uses the admin related endpoint in editor preview and scopes cache keys by tenant and product", async () => {
    window.localStorage.setItem("tenant_id", "tenant-9");
    contextState.isAdminPreview = true;
    contextState.identifier = "1";
    pathState.path = "/admin/online-store/pages/product-layout";
    apiGet.mockResolvedValue({
      data: { data: [relatedItem(2, "Gợi ý quản trị")] },
    });
    const client = createTestQueryClient();

    render(
      <QueryClientProvider client={client}>
        <ProductRelated source="semantic" />
      </QueryClientProvider>,
    );

    await waitFor(() =>
      expect(apiGet).toHaveBeenCalledWith("/admin/products/1/related", {
        params: { limit: 8 },
      }),
    );
    expect(await screen.findByText("Gợi ý quản trị")).toBeTruthy();

    const keys = client.getQueryCache().getAll().map((query) => query.queryKey);
    expect(keys.some((key) => key.includes("localhost:tenant-9") && key.includes("1"))).toBe(
      true,
    );
  });

  it("shows informative preview states for missing product, empty results and errors", async () => {
    contextState.isAdminPreview = true;
    contextState.identifier = "";
    pathState.path = "/admin/online-store/pages/product-layout";
    contextState.product = null;

    render(<ProductRelated source="semantic" />, { wrapper: QueryWrapper });
    expect(
      screen.getByText("Chọn sản phẩm xem trước để hiển thị gợi ý sản phẩm."),
    ).toBeTruthy();
    expect(apiGet).not.toHaveBeenCalled();

    cleanup();
    resetContext();
    contextState.isAdminPreview = true;
    contextState.identifier = "1";
    pathState.path = "/admin/online-store/pages/product-layout";

    render(<ProductRelated source="semantic" />, { wrapper: QueryWrapper });
    expect(
      await screen.findByText("Chưa có sản phẩm gợi ý cho sản phẩm này."),
    ).toBeTruthy();

    cleanup();
    apiGet.mockRejectedValue(new Error("related failed"));

    render(<ProductRelated source="semantic" />, { wrapper: QueryWrapper });
    expect(await screen.findByText("Không tải được sản phẩm gợi ý.")).toBeTruthy();
  });

  it("hides the semantic section on public empty and error states", async () => {
    const empty = render(<ProductRelated source="semantic" />, { wrapper: QueryWrapper });
    await waitFor(() => expect(apiGet).toHaveBeenCalled());
    await waitFor(() => expect(empty.container.firstChild).toBeNull());

    cleanup();
    apiGet.mockClear();
    apiGet.mockRejectedValue(new Error("related failed"));

    const errored = render(<ProductRelated source="semantic" />, {
      wrapper: QueryWrapper,
    });
    await waitFor(() => expect(apiGet).toHaveBeenCalled());
    await waitFor(() => expect(errored.container.firstChild).toBeNull());
  });

  it("does not show a previous product's related cards after the product changes", async () => {
    apiGet.mockImplementation(async (url: string) => {
      if (url === "/products/san-pham-a/related") {
        return { data: { data: [relatedItem(10, "Gợi ý A")] } };
      }
      if (url === "/products/san-pham-b/related") {
        return { data: { data: [relatedItem(20, "Gợi ý B")] } };
      }
      throw new Error(`unexpected GET ${url}`);
    });

    const client = createTestQueryClient();
    const ui = (
      <QueryClientProvider client={client}>
        <ProductRelated source="semantic" />
      </QueryClientProvider>
    );
    const { rerender } = render(ui);

    expect(await screen.findByText("Gợi ý A")).toBeTruthy();
    const firstKeys = client.getQueryCache().getAll().map((query) => query.queryKey);
    expect(firstKeys.some((key) => key.includes("localhost") && key.includes("1"))).toBe(true);

    contextState.product = productB;
    contextState.identifier = "san-pham-b";
    pathState.path = "/lshop/products/san-pham-b";
    rerender(
      <QueryClientProvider client={client}>
        <ProductRelated source="semantic" />
      </QueryClientProvider>,
    );

    await waitFor(() =>
      expect(apiGet).toHaveBeenCalledWith("/products/san-pham-b/related", {
        params: { limit: 8 },
      }),
    );
    expect(screen.queryByText("Gợi ý A")).toBeNull();
    expect(await screen.findByText("Gợi ý B")).toBeTruthy();

    const nextKeys = client.getQueryCache().getAll().map((query) => query.queryKey);
    expect(nextKeys.some((key) => key.includes("localhost") && key.includes("2"))).toBe(true);
  });
});
