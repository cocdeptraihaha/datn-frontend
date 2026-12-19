import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ContentPage, { generateMetadata } from "@/app/(storefront)/[store]/[slug]/page";

const { getPageMock, notFoundMock } = vi.hoisted(() => ({
  getPageMock: vi.fn(),
  notFoundMock: vi.fn(() => {
    throw new Error("NEXT_NOT_FOUND");
  }),
}));

vi.mock("next/navigation", () => ({ notFound: notFoundMock }));
vi.mock("@/page-builder/services/site-pages-server", () => ({
  getPublishedSitePage: getPageMock,
}));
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

describe("ContentPage custom page route", () => {
  beforeEach(() => {
    getPageMock.mockReset();
    notFoundMock.mockClear();
  });

  afterEach(() => cleanup());

  it("renders any published content slug, not only about/contact", async () => {
    getPageMock.mockResolvedValue({
      slug: "gioi-thieu",
      title: "Giới thiệu",
      published_data: {
        content: [{ type: "StorySection", props: { id: "story" } }],
        root: { props: { title: "Giới thiệu" } },
      },
    });

    const element = await ContentPage({
      params: Promise.resolve({ store: "lshop", slug: "gioi-thieu" }),
    });
    render(element);

    expect(getPageMock).toHaveBeenCalledWith("gioi-thieu");
    expect(screen.getByTestId("chrome").getAttribute("data-tenant")).toBe("lshop");
    expect(screen.getByTestId("site-renderer").textContent).toBe("StorySection");

    const metadata = await generateMetadata({
      params: Promise.resolve({ store: "lshop", slug: "gioi-thieu" }),
    });
    expect(metadata.title).toBe("Giới thiệu - lshop");
  });

  it("rejects reserved layout slugs and missing pages with notFound", async () => {
    await expect(
      ContentPage({ params: Promise.resolve({ store: "lshop", slug: "product-layout" }) }),
    ).rejects.toThrow("NEXT_NOT_FOUND");
    expect(getPageMock).not.toHaveBeenCalled();
    expect(notFoundMock).toHaveBeenCalledTimes(1);

    getPageMock.mockResolvedValue(null);
    await expect(
      ContentPage({ params: Promise.resolve({ store: "lshop", slug: "khong-ton-tai" }) }),
    ).rejects.toThrow("NEXT_NOT_FOUND");

    getPageMock.mockClear();
    const metadata = await generateMetadata({
      params: Promise.resolve({ store: "lshop", slug: "collection-layout" }),
    });
    expect(metadata.title).toBe("Không tìm thấy trang - lshop");
    expect(getPageMock).not.toHaveBeenCalled();
  });
});
