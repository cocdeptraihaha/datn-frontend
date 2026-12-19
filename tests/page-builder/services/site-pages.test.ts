import { beforeEach, describe, expect, it, vi } from "vitest";
import api from "@/lib/api";
import { isLayoutSlug, parseLayoutSlug } from "@/page-builder/layout-slugs";
import type { SitePageData } from "@/page-builder/types";
import {
  createSitePage,
  fetchSitePage,
  fetchSitePageVersions,
  publishSitePage,
  restoreSitePageVersion,
  saveSitePageDraft,
} from "@/page-builder/services/site-pages";

vi.mock("@/lib/api", () => ({
  default: { get: vi.fn(), post: vi.fn(), put: vi.fn() },
}));

const getMock = api.get as unknown as ReturnType<typeof vi.fn>;
const postMock = api.post as unknown as ReturnType<typeof vi.fn>;
const putMock = api.put as unknown as ReturnType<typeof vi.fn>;

describe("layout slug contract", () => {
  it("resolves the four reserved layout slug shapes", () => {
    expect(parseLayoutSlug("product-layout")).toMatchObject({
      kind: "product-shop",
      pageType: "product",
    });
    expect(parseLayoutSlug("product-layout-category-12")).toMatchObject({
      kind: "product-category",
      categoryId: 12,
    });
    expect(parseLayoutSlug("product-layout-product-7")).toMatchObject({
      kind: "product-product",
      productId: 7,
    });
    expect(parseLayoutSlug("collection-layout")).toMatchObject({
      kind: "collection",
      pageType: "collection",
    });
    expect(parseLayoutSlug("about")).toBeNull();
    expect(isLayoutSlug("product-layout-category-1")).toBe(true);
    expect(isLayoutSlug("collection-layout")).toBe(true);
    expect(isLayoutSlug("product-layouts-guide")).toBe(false);
  });
});

describe("site-pages layout endpoints", () => {
  beforeEach(() => {
    getMock.mockReset();
    postMock.mockReset();
    putMock.mockReset();
  });

  it("creates an empty draft through POST /admin/site-pages", async () => {
    postMock.mockResolvedValue({
      data: { data: { slug: "about-us", title: "Về chúng tôi", page_type: "content" } },
    });

    const page = await createSitePage({
      slug: "about-us",
      title: "Về chúng tôi",
      page_type: "content",
    });

    expect(postMock).toHaveBeenCalledWith("/admin/site-pages", {
      slug: "about-us",
      title: "Về chúng tôi",
      page_type: "content",
    });
    expect(page.slug).toBe("about-us");
  });

  it("forwards an explicit tenant header for store creation theme setup", async () => {
    getMock.mockResolvedValue({ data: { data: { slug: "home" } } });
    putMock.mockResolvedValue({ data: { data: { slug: "home", draft_version: 2 } } });
    postMock.mockResolvedValue({ data: { data: { slug: "home", published_version: 2 } } });
    const config = { headers: { "X-Tenant-Id": "tenant-new" } };
    const emptyPage = { content: [], root: { props: {} } } as SitePageData;

    await fetchSitePage("home", { tenantId: "tenant-new" });
    expect(getMock).toHaveBeenCalledWith("/admin/site-pages/home", config);

    await saveSitePageDraft("home", emptyPage, 1, "Trang chủ", { tenantId: "tenant-new" });
    expect(putMock).toHaveBeenCalledWith(
      "/admin/site-pages/home/draft",
      { expected_version: 1, data: emptyPage, title: "Trang chủ" },
      config,
    );

    await publishSitePage("home", 2, { tenantId: "tenant-new" });
    expect(postMock).toHaveBeenCalledWith(
      "/admin/site-pages/home/publish",
      { expected_version: 2 },
      config,
    );
  });

  it("loads versions and restores a version into the draft only", async () => {
    getMock.mockResolvedValue({
      data: { data: [{ version: 3, published_at: "2026-12-01T00:00:00Z" }] },
    });
    postMock.mockResolvedValue({ data: { data: { slug: "about", draft_version: 8 } } });

    const versions = await fetchSitePageVersions("about");
    expect(getMock).toHaveBeenCalledWith("/admin/site-pages/about/versions");
    expect(versions).toEqual([{ version: 3, published_at: "2026-12-01T00:00:00Z" }]);

    const restored = await restoreSitePageVersion("about", 3, 7);
    expect(postMock).toHaveBeenCalledWith("/admin/site-pages/about/versions/3/restore", {
      expected_version: 7,
    });
    expect(restored?.draft_version).toBe(8);
  });
});
