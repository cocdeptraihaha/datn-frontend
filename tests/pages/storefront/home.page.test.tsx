import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Home, { generateMetadata } from "@/app/(storefront)/[store]/page";

const { getPageMock } = vi.hoisted(() => ({ getPageMock: vi.fn() }));

vi.mock("@/page-builder/services/site-pages-server", () => ({
  getPublishedSitePage: getPageMock,
}));
vi.mock("@/components/storefront/StorefrontPageChrome", () => ({
  default: ({
    tenantName,
    children,
  }: {
    tenantName: string;
    children: React.ReactNode;
  }) => (
    <div data-testid="chrome" data-tenant={tenantName}>
      {children}
    </div>
  ),
}));
vi.mock("@/components/storefront/StorefrontFallback", () => ({
  default: ({ tenantName }: { tenantName: string }) => (
    <div data-testid="fallback">{tenantName}</div>
  ),
}));
vi.mock("@/page-builder/renderer/SitePageRenderer", () => ({
  default: ({ data }: { data: { content: Array<{ type: string }> } }) => (
    <div data-testid="renderer">{data.content.map((block) => block.type).join(",")}</div>
  ),
}));

const renderHome = async (store: string) => {
  const element = await Home({ params: Promise.resolve({ store }) });
  return render(element);
};

describe("storefront home route", () => {
  beforeEach(() => {
    getPageMock.mockReset();
  });

  afterEach(() => cleanup());

  it("falls back to the storefront layout when no home page is published", async () => {
    getPageMock.mockResolvedValue(null);

    await renderHome("lshop");

    expect(getPageMock).toHaveBeenCalledWith("home");
    expect(screen.getByTestId("chrome").getAttribute("data-tenant")).toBe("lshop");
    expect(screen.getByTestId("fallback").textContent).toBe("lshop");
    expect(screen.queryByTestId("renderer")).toBeNull();

    const metadata = await generateMetadata({ params: Promise.resolve({ store: "lshop" }) });
    expect(metadata.title).toBe("lshop - Cửa hàng trực tuyến");
    expect(metadata.description).toBe("Khám phá sản phẩm tại lshop.");
  });

  it("places the category grid before the product grid for published content", async () => {
    getPageMock.mockResolvedValue({
      slug: "home",
      title: "Trang chủ",
      published_data: {
        content: [
          { type: "HeroSection", props: { id: "hero" } },
          { type: "ProductGrid", props: { id: "products" } },
          { type: "CategoryGrid", props: { id: "categories" } },
        ],
        root: { props: { title: "Trang chủ" } },
      },
    });

    await renderHome("lshop");

    expect(screen.getByTestId("renderer").textContent).toBe(
      "HeroSection,CategoryGrid,ProductGrid",
    );
    expect(screen.queryByTestId("fallback")).toBeNull();

    const metadata = await generateMetadata({ params: Promise.resolve({ store: "lshop" }) });
    expect(metadata.title).toBe("Trang chủ - lshop");
    expect(metadata.description).toBe("Khám phá Trang chủ tại lshop.");
  });
});
