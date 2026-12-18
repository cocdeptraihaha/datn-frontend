import { describe, expect, it } from "vitest";
import { validateSitePageDraftData } from "@/page-builder/site-page-schema";
import {
  createDefaultProductLayout,
  productLayouts,
  type ProductLayoutPreset,
} from "./product-layouts";

const ALLOWED_BLOCK_TYPES = new Set([
  "HeroSection",
  "RichTextSection",
  "ImageSection",
  "ProductGrid",
  "CategoryGrid",
  "BenefitsSection",
  "ProductSearch",
  "FaqSection",
  "ImageGallery",
  "PromoBanner",
  "IconCard",
  "CampaignBanner",
  "GridSection",
  "StorySection",
  "TeamSection",
  "ContactSection",
  "PolicySection",
  "TimelineSection",
  "StatsSection",
  "TestimonialsSection",
  "FaqCategories",
  "ProductGallery",
  "ProductHeading",
  "ProductPrice",
  "ProductVariants",
  "ProductPurchase",
  "ProductDescription",
  "ProductSpecs",
  "ProductReviews",
  "ProductRelated",
  "CollectionListing",
]);

const PRODUCT_BLOCK_TYPES = [
  "ProductGallery",
  "ProductHeading",
  "ProductPrice",
  "ProductVariants",
  "ProductPurchase",
  "ProductDescription",
  "ProductSpecs",
  "ProductReviews",
  "ProductRelated",
];

const GRID_PRESETS = ["one", "halves", "third-left", "third-right", "thirds", "quarters"];
const GRID_SLOTS = ["column1", "column2", "column3", "column4"];

type RawBlock = { type: string; props: Record<string, unknown> };

type RawData = {
  content: RawBlock[];
  root?: { props?: Record<string, unknown> };
};

const flattenBlocks = (data: RawData): RawBlock[] => {
  const blocks: RawBlock[] = [];
  const walk = (list: RawBlock[]) => {
    for (const block of list) {
      blocks.push(block);
      if (block.type === "GridSection") {
        for (const slot of GRID_SLOTS) {
          const value = block.props?.[slot];
          if (Array.isArray(value)) {
            walk(value as RawBlock[]);
          }
        }
      }
    }
  };
  walk(data.content);
  return blocks;
};

const gridsOf = (data: RawData): RawBlock[] =>
  flattenBlocks(data).filter((block) => block.type === "GridSection");

const depthOf = (value: unknown): number => {
  if (!value || typeof value !== "object") {
    return 1;
  }

  const items = Array.isArray(value) ? value : Object.values(value);
  return 1 + Math.max(0, ...items.map(depthOf));
};

const presetById = (id: string): ProductLayoutPreset =>
  productLayouts.find((preset) => preset.id === id)!;

describe("product layout presets", () => {
  it("exports the default product layout and seven distinct choices", () => {
    expect(productLayouts).toHaveLength(7);
    expect(productLayouts.map((preset) => preset.name)).toEqual([
      "Cơ bản 6/6",
      "Thời trang",
      "Điện tử & công nghệ",
      "Mỹ phẩm",
      "Cao cấp",
      "Landing page",
      "Tối giản",
    ]);
    expect(new Set(productLayouts.map((preset) => preset.id)).size).toBe(7);
    expect(new Set(productLayouts.map((preset) => preset.name)).size).toBe(7);
    expect(new Set(productLayouts.map((preset) => preset.description)).size).toBe(7);

    const defaultLayout = createDefaultProductLayout();
    expect(defaultLayout.root?.props?.title).toBe("Trang chi tiết sản phẩm");
    expect(validateSitePageDraftData(defaultLayout)).toEqual({
      valid: true,
      issues: [],
    });
    expect(defaultLayout).toEqual(productLayouts[0].product);
    expect(createDefaultProductLayout()).not.toBe(createDefaultProductLayout());

    const signatures = productLayouts.map((preset) => JSON.stringify(preset.product));
    expect(new Set(signatures).size).toBe(7);
  });

  it("passes the shared schema with valid blocks and globally unique ids", () => {
    const ids = new Set<string>();
    const allBlockIds: string[] = [];

    for (const preset of productLayouts) {
      const data = preset.product as unknown as RawData;
      const blocks = flattenBlocks(data);

      expect(validateSitePageDraftData(preset.product)).toEqual({
        valid: true,
        issues: [],
      });
      expect(data.content.length).toBeGreaterThan(0);
      expect(data.root?.props?.title).toBeTruthy();
      expect(Object.keys(data.root?.props ?? {})).toEqual(["title"]);
      expect(blocks.length).toBeLessThanOrEqual(100);
      expect(depthOf(data)).toBeLessThanOrEqual(12);

      for (const block of blocks) {
        expect(ALLOWED_BLOCK_TYPES.has(block.type)).toBe(true);
        expect(block.props && typeof block.props === "object").toBe(true);
        if (block.type === "ProductPurchase") {
          expect(block.props.stickyMobile ?? false).toBe(false);
        }
        const id = String(block.props.id ?? "");
        expect(id).toMatch(/^[a-z0-9][a-z0-9-]*$/);
        expect(id.length).toBeLessThanOrEqual(120);
        expect(ids.has(id)).toBe(false);
        ids.add(id);
        allBlockIds.push(id);
      }

      const serialized = JSON.stringify(data);
      expect(serialized).not.toContain('"media":');
      expect(serialized).not.toContain('"url":');
    }

    expect(new Set(allBlockIds).size).toBe(allBlockIds.length);
  });

  it("keeps every layout editable and responsive with native GridSections that stack on mobile", () => {
    for (const preset of productLayouts) {
      const data = preset.product as unknown as RawData;
      const blocks = flattenBlocks(data);
      const blockTypes = new Set(blocks.map((block) => block.type));

      for (const type of PRODUCT_BLOCK_TYPES) {
        expect(blockTypes.has(type)).toBe(true);
      }

      const grids = gridsOf(data);
      expect(grids.length).toBeGreaterThan(0);

      for (const grid of grids) {
        expect(GRID_PRESETS).toContain(grid.props.preset);
        const spans = grid.props.spans as Record<string, Record<string, number>>;
        expect(spans && typeof spans === "object").toBe(true);

        const activeSlots = GRID_SLOTS.filter((slot) => {
          const children = grid.props[slot];
          return Array.isArray(children) && children.length > 0;
        });
        expect(activeSlots.length).toBeGreaterThan(0);
        expect(Object.keys(spans).sort()).toEqual([...activeSlots].sort());

        let desktopTotal = 0;
        let tabletTotal = 0;
        for (const slot of activeSlots) {
          const span = spans[slot];
          expect(span.mobile).toBe(12);
          for (const breakpoint of ["mobile", "tablet", "desktop"] as const) {
            expect(Number.isInteger(span[breakpoint])).toBe(true);
            expect(span[breakpoint]).toBeGreaterThanOrEqual(1);
            expect(span[breakpoint]).toBeLessThanOrEqual(12);
          }
          desktopTotal += span.desktop;
          tabletTotal += span.tablet;

          for (const child of grid.props[slot] as RawBlock[]) {
            expect(child.type).not.toBe("GridSection");
          }
        }
        expect(desktopTotal).toBe(12);
        expect(tabletTotal).toBe(12);
      }
    }
  });

  it("provides genuinely distinct compositions for each product layout", () => {
    const basic = presetById("product-layout-basic").product as unknown as RawData;
    const basicGrid = gridsOf(basic)[0];
    expect(basicGrid.props.preset).toBe("halves");
    expect(basicGrid.props.spans).toEqual({
      column1: { mobile: 12, tablet: 6, desktop: 6 },
      column2: { mobile: 12, tablet: 6, desktop: 6 },
    });

    const fashion = presetById("product-layout-fashion").product as unknown as RawData;
    const fashionGrid = gridsOf(fashion)[0];
    expect(fashionGrid.props.stickyColumn).toBe("column2");
    expect(fashionGrid.props.spans).toEqual({
      column1: { mobile: 12, tablet: 8, desktop: 8 },
      column2: { mobile: 12, tablet: 4, desktop: 4 },
    });

    const electronics =
      presetById("product-layout-electronics").product as unknown as RawData;
    const electronicsGrid = gridsOf(electronics)[0];
    expect(electronicsGrid.props.preset).toBe("thirds");
    expect(electronicsGrid.props.spans).toEqual({
      column1: { mobile: 12, tablet: 4, desktop: 4 },
      column2: { mobile: 12, tablet: 4, desktop: 4 },
      column3: { mobile: 12, tablet: 4, desktop: 4 },
    });
    expect(
      flattenBlocks(electronics).find((block) => block.type === "ProductSpecs")?.props.mode,
    ).toBe("highlights");

    const beauty = presetById("product-layout-beauty").product as unknown as RawData;
    const beautyBlocks = flattenBlocks(beauty);
    expect(
      beautyBlocks.find((block) => block.type === "ProductGallery")?.props.layout,
    ).toBe("stacked");
    expect(beautyBlocks.some((block) => block.type === "StorySection")).toBe(true);
    expect(gridsOf(beauty)[0].props.spans).toEqual({
      column1: { mobile: 12, tablet: 7, desktop: 7 },
      column2: { mobile: 12, tablet: 5, desktop: 5 },
    });

    const luxury = presetById("product-layout-luxury").product as unknown as RawData;
    const luxuryGrids = gridsOf(luxury);
    expect(luxuryGrids[0].props.preset).toBe("one");
    expect(luxuryGrids[0].props.maxWidth).toBe("full");
    expect((luxuryGrids[0].props.column1 as RawBlock[])[0].type).toBe("ProductGallery");
    expect(
      flattenBlocks(luxury).find((block) => block.type === "ProductHeading")?.props.alignment,
    ).toBe("center");

    const landing = presetById("product-layout-landing").product as unknown as RawData;
    const landingPurchases = flattenBlocks(landing).filter(
      (block) => block.type === "ProductPurchase",
    );
    expect(landingPurchases.length).toBeGreaterThanOrEqual(2);
    expect(new Set(landingPurchases.map((block) => block.props.id)).size).toBe(
      landingPurchases.length,
    );

    const minimal = presetById("product-layout-minimal").product as unknown as RawData;
    const minimalGrids = gridsOf(minimal);
    expect(minimalGrids).toHaveLength(1);
    expect(minimalGrids[0].props.preset).toBe("one");
    expect(minimalGrids[0].props.spans).toEqual({
      column1: { mobile: 12, tablet: 12, desktop: 12 },
    });
  });
});
