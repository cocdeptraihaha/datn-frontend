import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import CollectionFallbackPage from "@/app/(storefront)/[store]/collections/[slug]/CollectionFallbackPage";

const state = vi.hoisted(() => ({
  categories: [] as Array<{ id: number; name: string; slug: string }>,
  products: [] as Array<Record<string, unknown>>,
  pending: false,
  error: false,
  meta: undefined as Record<string, unknown> | undefined,
  lastParams: undefined as Record<string, unknown> | undefined,
  refetchMock: vi.fn(),
}));

const navigation = vi.hoisted(() => ({
  pushMock: vi.fn(),
  path: "/lshop/collections/ao",
  search: "",
}));

vi.mock("next/navigation", () => ({
  usePathname: () => navigation.path,
  useRouter: () => ({ push: navigation.pushMock }),
  useSearchParams: () => new URLSearchParams(navigation.search),
}));

vi.mock("@/features/catalog/queries", () => ({
  useCategoriesQuery: () => ({ data: { data: state.categories } }),
  useProductsQuery: (params: Record<string, unknown>) => {
    state.lastParams = params;
    return {
      data: state.meta ? { data: state.products, meta: state.meta } : { data: state.products },
      isPending: state.pending,
      isError: state.error,
      refetch: state.refetchMock,
    };
  }
}));

vi.mock("@/components/storefront/StorefrontPageChrome", () => ({
  default: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
vi.mock("@/components/storefront/StorefrontBanners", () => ({
  default: () => null,
}));
vi.mock("@/components/storefront/StorefrontThemeProvider", () => ({
  useStorefrontTheme: () => ({ banners: [] }),
}));
vi.mock("@/components/storefront/ProductCard", () => ({
  default: ({ product }: { product: { name: string } }) => <div>{product.name}</div>,
}));

const staticNeutralPattern = /\b(?:slate|gray|zinc|neutral|blue)-\d+|\b(?:bg-white|text-white|bg-black|text-black)\b/;

describe("CollectionFallbackPage", () => {
  beforeEach(() => {
    state.categories = [
      { id: 1, name: "Áo", slug: "ao" },
      { id: 2, name: "Quần", slug: "quan" },
    ];
    state.products = [{ id: 1, name: "Áo thun", slug: "ao-thun", base_price: 100000 }];
    state.pending = false;
    state.error = false;
    state.meta = undefined;
    state.lastParams = undefined;
    state.refetchMock.mockReset();
    navigation.pushMock.mockReset();
    navigation.path = "/lshop/collections/ao";
    navigation.search = "";
  });

  afterEach(() => cleanup());

  it("uses tenant palette tokens for navigation, filters and cards", () => {
    const { container } = render(<CollectionFallbackPage store="lshop" slug="ao" />);

    expect(screen.getByRole("heading", { name: "Áo" })).toBeTruthy();
    expect(screen.getByText("1 sản phẩm").className).toContain("sf-muted");

    const homeLink = screen.getByRole("link", { name: "Trang chủ" });
    expect(homeLink.className).toContain("hover:text-tenant-foreground");
    expect(homeLink.className).toContain("hover:underline");
    expect(homeLink.className).not.toContain("hover:text-tenant-primary");

    const active = screen.getByRole("link", { name: "Áo" });
    expect(active.className).toContain("bg-tenant-primary");
    expect(active.className).toContain("text-tenant-primary-foreground");
    expect(active.className).not.toContain("bg-tenant-primary/10");

    const inactive = screen.getByRole("link", { name: "Quần" });
    expect(inactive.className).toContain("text-tenant-foreground/70");
    expect(inactive.className).toContain("hover:bg-tenant-background");
    expect(inactive.className).toContain("hover:text-tenant-foreground");

    const select = screen.getByRole("combobox");
    expect(select.className).toContain("border-tenant-foreground/10");
    expect(select.className).toContain("bg-tenant-surface");
    expect(select.className).toContain("text-tenant-foreground");
    expect(select.className).toContain("focus-visible:ring-tenant-primary");

    const sidebar = container.querySelector("aside > div");
    expect(sidebar?.className).toContain("border-tenant-foreground/10");
    expect(sidebar?.className).toContain("bg-tenant-surface");
    expect(sidebar?.className).toContain("shadow-tenant-foreground/[0.02]");

    expect(container.innerHTML).not.toMatch(staticNeutralPattern);
  });

  it("uses tenant palette tokens for loading skeletons and the empty state", () => {
    state.pending = true;
    const loading = render(<CollectionFallbackPage store="lshop" slug="ao" />);

    expect(screen.getByText("Đang tải sản phẩm...").className).toContain("sf-muted");
    const skeleton = loading.container.querySelector(".animate-pulse");
    expect(skeleton?.className).toContain("bg-tenant-background");
    expect(skeleton?.parentElement?.className).toContain("border-tenant-foreground/10");
    expect(loading.container.innerHTML).not.toMatch(staticNeutralPattern);
    loading.unmount();

    state.pending = false;
    state.products = [];
    const empty = render(<CollectionFallbackPage store="lshop" slug="ao" />);

    expect(screen.getByText("Chưa có sản phẩm nào").className).toContain("sf-muted");
    const emptyCard = screen.getByText("Chưa có sản phẩm nào").parentElement;
    expect(emptyCard?.className).toContain("border-dashed");
    expect(emptyCard?.className).toContain("border-tenant-foreground/10");
    expect(emptyCard?.className).toContain("bg-tenant-surface/70");
    expect(emptyCard?.className).toContain("sf-muted");
    expect(empty.container.innerHTML).not.toMatch(staticNeutralPattern);
  });

  it("renders URL-driven search results with count, filters and pagination", () => {
    navigation.path = "/lshop/collections/all";
    navigation.search = "search=chao&sort=price_asc&page=2";
    state.meta = { total: 25, last_page: 3 };
    state.products = [{ id: 1, name: "Chảo chống dính", slug: "chao", base_price: 100000 }];

    render(<CollectionFallbackPage store="lshop" slug="all" />);

    expect(screen.getByRole("heading", { name: "Kết quả tìm kiếm" })).toBeTruthy();
    expect(screen.getByText("25 kết quả tìm kiếm cho “chao”").className).toContain("sf-muted");
    expect(state.lastParams).toEqual(
      expect.objectContaining({ search: "chao", sort: "price_asc", page: 2, per_page: 24 }),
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

    expect(screen.getByRole("button", { name: "Trang 2" }).getAttribute("aria-current")).toBe("page");
    fireEvent.click(screen.getByRole("button", { name: "Trang sau" }));
    expect(navigation.pushMock).toHaveBeenLastCalledWith(
      "/lshop/collections/all?search=chao&sort=price_asc&page=3",
    );
    fireEvent.click(screen.getByRole("button", { name: "Trang 1" }));
    expect(navigation.pushMock).toHaveBeenLastCalledWith(
      "/lshop/collections/all?search=chao&sort=price_asc",
    );
    fireEvent.click(screen.getByRole("button", { name: "Trang cuối" }));
    expect(navigation.pushMock).toHaveBeenLastCalledWith(
      "/lshop/collections/all?search=chao&sort=price_asc&page=3",
    );
  });

  it("defaults search sorting to relevance and writes sort changes to the URL", () => {
    navigation.path = "/lshop/collections/all";
    navigation.search = "search=chao";
    state.meta = { total: 2, last_page: 1 };

    render(<CollectionFallbackPage store="lshop" slug="all" />);

    expect(state.lastParams).toEqual(
      expect.objectContaining({ search: "chao", sort: "relevance", page: 1 }),
    );
    const select = screen.getByRole("combobox") as HTMLSelectElement;
    expect(select.value).toBe("relevance");

    fireEvent.change(select, { target: { value: "price_desc" } });
    expect(navigation.pushMock).toHaveBeenLastCalledWith(
      "/lshop/collections/all?search=chao&sort=price_desc",
    );
  });

  it("reflects URL changes for back/forward navigation", () => {
    navigation.path = "/lshop/collections/all";
    navigation.search = "search=chao&page=2";
    state.meta = { total: 25, last_page: 3 };

    const { rerender } = render(<CollectionFallbackPage store="lshop" slug="all" />);
    expect(state.lastParams).toEqual(
      expect.objectContaining({ search: "chao", page: 2, sort: "relevance" }),
    );

    navigation.search = "search=chao";
    rerender(<CollectionFallbackPage store="lshop" slug="all" />);
    expect(state.lastParams).toEqual(
      expect.objectContaining({ search: "chao", page: 1, sort: "relevance" }),
    );
  });

  it("shows search empty and error states", () => {
    navigation.path = "/lshop/collections/all";
    navigation.search = "search=khong";
    state.products = [];

    const first = render(<CollectionFallbackPage store="lshop" slug="all" />);
    expect(screen.getByText("Không tìm thấy sản phẩm cho “khong”.")).toBeTruthy();
    expect(screen.getByText("Hãy thử từ khóa khác hoặc chọn danh mục khác.")).toBeTruthy();
    first.unmount();

    state.error = true;
    render(<CollectionFallbackPage store="lshop" slug="all" />);
    expect(screen.getByRole("alert").textContent).toContain(
      "Không thể tải sản phẩm. Vui lòng thử lại.",
    );
    fireEvent.click(screen.getByRole("button", { name: "Thử lại" }));
    expect(state.refetchMock).toHaveBeenCalledTimes(1);
  });
});
