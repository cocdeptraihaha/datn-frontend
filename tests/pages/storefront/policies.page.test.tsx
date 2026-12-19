import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import PolicyPage, { generateMetadata } from "@/app/(storefront)/[store]/policies/[slug]/page";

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

describe("PolicyPage route", () => {
  beforeEach(() => {
    getPageMock.mockReset();
    notFoundMock.mockClear();
  });

  afterEach(() => cleanup());

  it("renders custom published policy pages", async () => {
    getPageMock.mockResolvedValue({
      slug: "bao-hanh",
      title: "Chính sách bảo hành",
      published_data: {
        content: [{ type: "PolicySection", props: { id: "policy" } }],
        root: { props: { title: "Chính sách bảo hành" } },
      },
    });

    const element = await PolicyPage({
      params: Promise.resolve({ store: "lshop", slug: "bao-hanh" }),
    });
    render(element);

    expect(getPageMock).toHaveBeenCalledWith("bao-hanh");
    expect(screen.getByTestId("site-renderer").textContent).toBe("PolicySection");

    const metadata = await generateMetadata({
      params: Promise.resolve({ store: "lshop", slug: "bao-hanh" }),
    });
    expect(metadata.title).toBe("Chính sách bảo hành - lshop");
  });

  it("returns notFound for an unpublished policy", async () => {
    getPageMock.mockResolvedValue(null);

    await expect(
      PolicyPage({ params: Promise.resolve({ store: "lshop", slug: "khong-co" }) }),
    ).rejects.toThrow("NEXT_NOT_FOUND");
    expect(notFoundMock).toHaveBeenCalledTimes(1);
  });

  it("does not apply the generic content reserved-layout guard", async () => {
    getPageMock.mockResolvedValue({
      slug: "product-layout",
      title: "Chính sách bố cục",
      published_data: {
        content: [{ type: "PolicySection", props: { id: "policy" } }],
        root: { props: { title: "Chính sách bố cục" } },
      },
    });

    const metadata = await generateMetadata({
      params: Promise.resolve({ store: "lshop", slug: "product-layout" }),
    });
    expect(getPageMock).toHaveBeenCalledWith("product-layout");
    expect(metadata.title).toBe("Chính sách bố cục - lshop");

    const element = await PolicyPage({
      params: Promise.resolve({ store: "lshop", slug: "product-layout" }),
    });
    render(element);

    expect(screen.getByTestId("site-renderer").textContent).toBe("PolicySection");
  });
});
