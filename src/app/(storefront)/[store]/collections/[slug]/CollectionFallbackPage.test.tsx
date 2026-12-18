import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import CollectionFallbackPage from "./CollectionFallbackPage";

const state = vi.hoisted(() => ({
  categories: [] as Array<{ id: number; name: string; slug: string }>,
  products: [] as Array<Record<string, unknown>>,
  pending: false,
}));

vi.mock("@/lib/queries", () => ({
  useCategoriesQuery: () => ({ data: { data: state.categories } }),
  useProductsQuery: () => ({
    data: { data: state.products },
    isPending: state.pending,
  }),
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
});
