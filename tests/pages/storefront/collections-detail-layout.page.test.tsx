import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import CollectionPage, { generateMetadata } from "@/app/(storefront)/[store]/collections/[slug]/page";

const { getPageMock } = vi.hoisted(() => ({ getPageMock: vi.fn() }));

vi.mock("@/page-builder/services/site-pages-server", async () => {
  const actual = await vi.importActual<typeof import("@/page-builder/layout-page")>(
    "@/page-builder/layout-page",
  );
  return {
    getPublishedSitePage: getPageMock,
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
vi.mock("@/page-builder/product/collection-context", () => ({
  CollectionLayoutProvider: ({
    collectionSlug,
    children,
  }: {
    collectionSlug: string;
    children: React.ReactNode;
  }) => (
    <div data-testid="collection-provider" data-slug={collectionSlug}>
      {children}
    </div>
  ),
}));
vi.mock("@/app/(storefront)/[store]/collections/[slug]/CollectionFallbackPage", () => ({
  default: ({ store, slug }: { store: string; slug: string }) => (
    <div data-testid="collection-fallback">
      {store}:{slug}
    </div>
  ),
}));

const layout = (content: unknown[]) => ({
  slug: "collection-layout",
  title: "Bố cục bộ sưu tập",
  published_data: { content, root: { props: { title: "Bố cục bộ sưu tập" } } },
});

const renderRoute = async (store: string, slug: string) => {
  const element = await CollectionPage({ params: Promise.resolve({ store, slug }) });
  return render(element);
};

describe("CollectionPage route wiring", () => {
  beforeEach(() => {
    getPageMock.mockReset();
  });

  afterEach(() => cleanup());

  it("renders the published collection layout with the active collection slug", async () => {
    getPageMock.mockResolvedValue(
      layout([{ type: "CollectionListing", props: { id: "listing" } }]),
    );

    await renderRoute("lshop", "ao");

    expect(getPageMock).toHaveBeenCalledWith("collection-layout");
    expect(screen.getByTestId("collection-provider").getAttribute("data-slug")).toBe("ao");
    expect(screen.getByTestId("site-renderer").textContent).toBe("CollectionListing");
    expect(screen.queryByTestId("collection-fallback")).toBeNull();

    const metadata = await generateMetadata({
      params: Promise.resolve({ store: "lshop", slug: "ao" }),
    });
    expect(metadata.title).toBe("Bố cục bộ sưu tập - lshop");
  });

  it.each([
    ["null", null],
    ["empty", layout([])],
    ["invalid", layout([{ type: "ScriptBlock", props: {} }])],
  ])("falls back to the hardcoded collection page for a %s layout", async (_label, value) => {
    getPageMock.mockResolvedValue(value);

    await renderRoute("lshop", "ao");

    expect(screen.getByTestId("collection-fallback").textContent).toBe("lshop:ao");
    expect(screen.queryByTestId("collection-provider")).toBeNull();
  });
});
