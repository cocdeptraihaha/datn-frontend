import { describe, expect, it } from "vitest";
import { contrastRatio } from "@/lib/storefront-theme";
import { validateSitePageDraftData } from "@/page-builder/site-page-schema";
import type { SitePageData } from "@/page-builder/types";
import {
  applyThemeKitLayout,
  applyThemeKitPalette,
  buildThemeKitHome,
  findThemeKitByTheme,
  getThemeKit,
  themeKits,
} from "@/page-builder/theme-kits";

type RawBlock = { type: string; props: Record<string, unknown> };
type RawData = {
  content: RawBlock[];
  root?: { props?: Record<string, unknown> };
  zones?: Record<string, RawBlock[]>;
};

const flattenBlocks = (data: RawData): RawBlock[] => {
  const blocks: RawBlock[] = [];
  const walk = (list: RawBlock[]) => {
    for (const block of list) {
      blocks.push(block);
      if (block.type === "GridSection") {
        for (const slot of ["column1", "column2", "column3", "column4"]) {
          const children = block.props[slot];
          if (Array.isArray(children)) {
            walk(children as RawBlock[]);
          }
        }
      }
    }
  };
  walk(data.content);
  return blocks;
};

describe("theme kits", () => {
  it("provides three distinct Vietnamese kits with accessible palettes", () => {
    expect(themeKits.map((kit) => kit.id)).toEqual(["minimal", "fashion", "modern"]);

    const paletteSignatures = themeKits.map(
      (kit) => `${kit.palette.primary}|${kit.palette.background}`,
    );
    expect(new Set(paletteSignatures).size).toBe(3);

    for (const kit of themeKits) {
      expect(kit.name).toBeTruthy();
      expect(kit.description).toBeTruthy();
      expect(contrastRatio(kit.palette.foreground, kit.palette.background)).toBeGreaterThanOrEqual(
        4.5,
      );
      expect(contrastRatio(kit.palette.foreground, kit.palette.surface)).toBeGreaterThanOrEqual(
        4.5,
      );
      expect(contrastRatio(kit.palette.primary, kit.palette.background)).toBeGreaterThanOrEqual(
        4.5,
      );
    }
  });

  it("builds schema-valid layouts with dynamic catalog blocks and the store name", () => {
    const storeName = "Tiệm Bánh Nhà Mây";

    for (const kit of themeKits) {
      const data = buildThemeKitHome(kit, { storeName, title: "Trang chủ" });
      const raw = data as unknown as RawData;

      expect(validateSitePageDraftData(data)).toEqual({ valid: true, issues: [] });

      const blocks = flattenBlocks(raw);
      const types = new Set(blocks.map((block) => block.type));
      expect(types.has("ProductGrid")).toBe(true);
      expect(types.has("CategoryGrid")).toBe(true);
      expect(types.has("HeroSection")).toBe(true);
      expect(types.has("TestimonialsSection")).toBe(false);
      expect(types.has("ProductReviews")).toBe(false);
      expect(types.has("CampaignBanner")).toBe(false);
      expect(types.has("PromoBanner")).toBe(false);

      const serialized = JSON.stringify(raw);
      expect(serialized).toContain(storeName);
      expect(serialized).not.toMatch(/giảm giá|ưu đãi|đánh giá khách hàng/i);
      expect(raw.root?.props?.theme).toEqual(kit.palette);
    }
  });

  it("keeps three different layout compositions", () => {
    const signatures = themeKits.map((kit) => {
      const data = buildThemeKitHome(kit, { storeName: "Shop" }) as unknown as RawData;
      return flattenBlocks(data)
        .map((block) => block.type)
        .join(",");
    });

    expect(new Set(signatures).size).toBe(3);
  });

  it("applies only the palette while preserving merchant blocks and root props", () => {
    const custom = {
      content: [
        {
          type: "RichTextSection",
          props: { id: "custom-block", title: "Nội dung riêng", content: "Giữ nguyên" },
        },
      ],
      root: {
        props: {
          title: "Tiêu đề riêng",
          storefrontBanners: [{ id: "banner-1", placement: "above-header", content: {} }],
        },
      },
    } as unknown as SitePageData;
    const fashion = getThemeKit("fashion")!;

    const next = applyThemeKitPalette(custom, fashion) as unknown as RawData;

    expect(next.content).toEqual((custom as unknown as RawData).content);
    expect(next.root?.props?.title).toBe("Tiêu đề riêng");
    expect(next.root?.props?.storefrontBanners).toEqual([
      { id: "banner-1", placement: "above-header", content: {} },
    ]);
    expect(next.root?.props?.theme).toEqual(fashion.palette);
  });

  it("replaces the layout only when explicitly requested and keeps title and banners", () => {
    const custom = {
      content: [
        {
          type: "RichTextSection",
          props: { id: "custom-block", title: "Nội dung riêng", content: "Thay thế" },
        },
      ],
      zones: { "custom-zone": [] },
      root: {
        props: {
          title: "Tiêu đề riêng",
          storefrontBanners: [{ id: "banner-1", placement: "footer", content: {} }],
        },
      },
    } as unknown as SitePageData;
    const modern = getThemeKit("modern")!;

    const next = applyThemeKitLayout(custom, modern, {
      storeName: "Shop Mới",
      title: "Trang chủ",
    }) as unknown as RawData;
    const expected = buildThemeKitHome(modern, {
      storeName: "Shop Mới",
      title: "Tiêu đề riêng",
    }) as unknown as RawData;

    expect(next.content).toEqual(expected.content);
    expect(next.root?.props?.title).toBe("Tiêu đề riêng");
    expect(next.root?.props?.theme).toEqual(modern.palette);
    expect(next.root?.props?.storefrontBanners).toEqual([
      { id: "banner-1", placement: "footer", content: {} },
    ]);
    expect(next.zones).toBeUndefined();
    expect(JSON.stringify(next.content)).toContain("Shop Mới");
  });

  it("matches kits by exact palette", () => {
    for (const kit of themeKits) {
      expect(findThemeKitByTheme({ ...kit.palette })?.id).toBe(kit.id);
    }
    expect(findThemeKitByTheme({ primary: "#123456" })).toBeNull();
    expect(findThemeKitByTheme(null)).toBeNull();
  });
});
