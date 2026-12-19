import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ProductDetailPage, { generateMetadata } from "@/app/(storefront)/[store]/products/[identifier]/page";

const { getLayoutMock } = vi.hoisted(() => ({ getLayoutMock: vi.fn() }));

vi.mock("@/page-builder/services/site-pages-server", async () => {
  const actual = await vi.importActual<typeof import("@/page-builder/layout-page")>(
    "@/page-builder/layout-page",
  );
  return {
    getPublishedProductLayout: getLayoutMock,
    isUsableLayoutPage: actual.isUsableLayoutPage,
  };
});

vi.mock("@/components/storefront/StorefrontPageChrome", () => ({
  default: ({ tenantName, children }: { tenantName: string; children: React.ReactNode }) => (
    <div data-testid="chrome" data-tenant={tenantName}>
      {children}
    </div>
  ),
}));
vi.mock("@/page-builder/renderer/SitePageRenderer", () => ({
  default: ({ data }: { data: { content: Array<{ type: string }> } }) => (
    <div data-testid="site-renderer">{data.content.map((block) => block.type).join(",")}</div>
  ),
}));
vi.mock("@/page-builder/product/product-context", () => ({
  ProductLayoutProvider: ({
    identifier,
    mode,
    children,
  }: {
    identifier: string;
    mode: string;
    children: React.ReactNode;
  }) => (
    <div data-testid="product-provider" data-identifier={identifier} data-mode={mode}>
      {children}
    </div>
  ),
}));
vi.mock("@/app/(storefront)/[store]/products/[identifier]/ProductDetailFallback", () => ({
  default: ({ identifier }: { identifier: string }) => (
    <div data-testid="product-fallback">{identifier}</div>
  ),
}));

const layout = (content: unknown[]) => ({
  slug: "product-layout",
  title: "Bố cục sản phẩm",
  published_data: {
    content,
    root: { props: { title: "Bố cục sản phẩm" } },
  },
});

const renderRoute = async (identifier: string) => {
  const element = await ProductDetailPage({
    params: Promise.resolve({ store: "lshop", identifier }),
  });
  return render(element);
};

describe("ProductDetailPage route wiring", () => {
  beforeEach(() => {
    getLayoutMock.mockReset();
  });

  afterEach(() => cleanup());

  it("renders the published product layout inside the tenant product provider", async () => {
    getLayoutMock.mockResolvedValue(
      layout([{ type: "ProductHeading", props: { id: "heading", headingLevel: "h1" } }]),
    );

    await renderRoute("ao-thun");

    expect(getLayoutMock).toHaveBeenCalledWith("ao-thun");
    expect(screen.getByTestId("chrome").getAttribute("data-tenant")).toBe("lshop");
    expect(screen.getByTestId("product-provider").getAttribute("data-identifier")).toBe("ao-thun");
    expect(screen.getByTestId("product-provider").getAttribute("data-mode")).toBe("storefront");
    expect(screen.getByTestId("site-renderer").textContent).toBe("ProductHeading");
    expect(screen.queryByTestId("product-fallback")).toBeNull();

    const metadata = await generateMetadata({
      params: Promise.resolve({ store: "lshop", identifier: "ao-thun" }),
    });
    expect(metadata.title).toBe("Bố cục sản phẩm - lshop");
  });

  it.each([
    ["null", null],
    ["empty", layout([])],
    ["invalid", layout([{ type: "ScriptBlock", props: {} }])],
  ])("falls back to the hardcoded product page for a %s layout", async (_label, value) => {
    getLayoutMock.mockResolvedValue(value);

    await renderRoute("ao-thun");

    expect(screen.getByTestId("product-fallback").textContent).toBe("ao-thun");
    expect(screen.queryByTestId("product-provider")).toBeNull();
    expect(screen.queryByTestId("site-renderer")).toBeNull();
  });
});
