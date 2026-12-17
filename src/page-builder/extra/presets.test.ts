import { describe, expect, it } from "vitest";
import { contrastRatio } from "@/lib/storefront-theme";
import { validateSitePageDraftData } from "@/page-builder/site-page-schema";
import {
  extraBlockNames,
  extraEditorComponents,
  extraPresets,
  extraRenderComponents,
  legacyLayoutPreset,
} from "./index";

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
          const value = block.props?.[slot];
          if (Array.isArray(value)) {
            walk(value as RawBlock[]);
          }
        }
      }
    }
  };
  walk(data.content);
  if (data.zones) {
    for (const list of Object.values(data.zones)) {
      walk(list);
    }
  }
  return blocks;
};

const checkLinks = (value: unknown, path: string, issues: string[]) => {
  if (Array.isArray(value)) {
    value.forEach((item, index) => checkLinks(item, `${path}[${index}]`, issues));
    return;
  }

  if (!value || typeof value !== "object") {
    return;
  }

  for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
    if (
      key.toLowerCase().endsWith("href") &&
      typeof item === "string" &&
      item !== "" &&
      !/^(\/|https?:\/\/)/i.test(item)
    ) {
      issues.push(`${path}.${key}: unsafe link ${item}`);
    }

    checkLinks(item, `${path}.${key}`, issues);
  }
};

const depthOf = (value: unknown): number => {
  if (!value || typeof value !== "object") {
    return 1;
  }

  const items = Array.isArray(value) ? value : Object.values(value);
  return 1 + Math.max(0, ...items.map(depthOf));
};

describe("extra exports", () => {
  it("exposes exact block names matching editor and render maps", () => {
    expect(extraBlockNames).toEqual([
      "StorySection",
      "TeamSection",
      "ContactSection",
      "PolicySection",
      "TimelineSection",
      "StatsSection",
      "TestimonialsSection",
      "FaqCategories",
    ]);
    expect(Object.keys(extraEditorComponents).sort()).toEqual(
      [...extraBlockNames].sort(),
    );
    expect(Object.keys(extraRenderComponents).sort()).toEqual(
      [...extraBlockNames].sort(),
    );

    for (const name of extraBlockNames) {
      const editor = extraEditorComponents[name];
      expect(editor.label).toBeTruthy();
      expect(editor.fields).toBeTruthy();
      expect(editor.defaultProps).toBeTruthy();
      expect(extraRenderComponents[name].render).toBeTypeOf("function");
    }
  });

  it("declares useful fields for media, arrays and layout options", () => {
    expect(extraEditorComponents.StorySection.fields?.image).toBeTruthy();
    const teamMembers = extraEditorComponents.TeamSection.fields?.members;
    expect(teamMembers?.type).toBe("array");
    const faqCategories = extraEditorComponents.FaqCategories.fields?.categories;
    expect(faqCategories?.type).toBe("array");
    expect(extraEditorComponents.StatsSection.fields?.columns).toBeTruthy();
    expect(extraEditorComponents.PolicySection.fields?.sections).toBeTruthy();
  });
});

describe("extra presets", () => {
  it("contains five distinct industry bundles plus an improved legacy layout", () => {
    expect(extraPresets.map((preset) => preset.id)).toEqual([
      "electronics",
      "fashion",
      "beauty",
      "interior",
      "food",
      "legacy",
    ]);

    for (const industry of ["electronics", "fashion", "beauty", "interior", "food"]) {
      expect(extraPresets.some((preset) => preset.industry === industry)).toBe(true);
    }

    expect(new Set(extraPresets.map((preset) => preset.id)).size).toBe(
      extraPresets.length,
    );
    expect(legacyLayoutPreset.id).toBe("legacy");
    expect(
      extraPresets.find((preset) => preset.id === "legacy"),
    ).toBe(legacyLayoutPreset);
  });

  it("uses distinct themes and compositions across the five industry bundles", () => {
    const industryPresets = extraPresets.filter(
      (preset) => preset.industry !== "general",
    );
    const themeKeys = industryPresets.map((preset) => {
      const theme = (preset.home as unknown as RawData).root?.props?.theme as Record<
        string,
        string
      >;
      return `${theme.primary}|${theme.background}`;
    });
    expect(new Set(themeKeys).size).toBe(5);

    const signatures = industryPresets.map((preset) =>
      (preset.home as unknown as RawData).content
        .map((block) => block.type)
        .join(","),
    );
    expect(new Set(signatures).size).toBe(5);

    const headingStyles = industryPresets.map((preset) =>
      JSON.stringify(preset.home),
    );
    expect(headingStyles.some((json) => json.includes('"serif"'))).toBe(true);
    expect(headingStyles.some((json) => json.includes('"sans"'))).toBe(true);
  });

  it("keeps product and collection templates complete and uses defaults minimally", () => {
    for (const preset of extraPresets) {
      const productData = preset.product as unknown as RawData;
      const collectionData = preset.collection as unknown as RawData;
      const productBlocks = flattenBlocks(productData);
      const productTypes = new Set(productBlocks.map((block) => block.type));

      for (const type of PRODUCT_BLOCK_TYPES) {
        expect(productTypes.has(type)).toBe(true);
      }

      const specs = productBlocks.find((block) => block.type === "ProductSpecs");
      expect(["grouped", "tabs", "accordion", "highlights"]).toContain(
        specs?.props.mode,
      );

      const collectionTypes = new Set(
        flattenBlocks(collectionData).map((block) => block.type),
      );
      expect(collectionTypes.has("CollectionListing")).toBe(true);

      expect(productData.root?.props?.theme).toBeUndefined();
      expect(collectionData.root?.props?.theme).toBeUndefined();
    }

    const minimalVariants = (extraPresets[0].product as unknown as RawData).content
      .flatMap((block) => (block.type === "GridSection" ? [] : [block]))
      .concat(
        ((extraPresets[0].product as unknown as RawData).content.find(
          (block) => block.type === "GridSection",
        )?.props.column2 as RawBlock[]) ?? [],
      );
    const variants = minimalVariants.find(
      (block) => block.type === "ProductVariants",
    );
    expect(Object.keys(variants?.props ?? {})).toEqual(["id"]);
  });

  it("keeps every preset within schema limits, with unique valid ids and safe links", () => {
    for (const preset of extraPresets) {
      for (const [pageName, data] of Object.entries({
        home: preset.home,
        product: preset.product,
        collection: preset.collection,
      })) {
        const raw = data as unknown as RawData;
        const blocks = flattenBlocks(raw);
        expect(blocks.length).toBeLessThanOrEqual(100);
        expect(raw.content.length).toBeGreaterThan(0);
        expect(raw.root?.props?.title).toBeTruthy();
        expect(Object.keys(raw.root?.props ?? {})).toEqual(
          expect.arrayContaining(["title"]),
        );

        const ids = new Set<string>();
        for (const block of blocks) {
          expect(ALLOWED_BLOCK_TYPES.has(block.type)).toBe(true);
          expect(block.props && typeof block.props === "object").toBe(true);
          const id = block.props.id;
          expect(typeof id).toBe("string");
          expect(String(id)).toMatch(/^[a-z0-9][a-z0-9-]*$/);
          expect(String(id).length).toBeLessThanOrEqual(120);
          expect(ids.has(String(id))).toBe(false);
          ids.add(String(id));

          if (block.type === "GridSection") {
            expect(["one", "halves", "third-left", "third-right", "thirds", "quarters"]).toContain(
              block.props.preset,
            );
            for (const slot of ["column1", "column2", "column3", "column4"]) {
              const children = block.props[slot];
              if (children !== undefined) {
                expect(Array.isArray(children)).toBe(true);
                for (const child of children as RawBlock[]) {
                  expect(child.type).not.toBe("GridSection");
                }
              }
            }
          }

          if (block.type === "StatsSection") {
            for (const item of (block.props.items as { value?: string }[]) ?? []) {
              expect(item.value ?? "").not.toMatch(/\d/);
            }
          }
        }

        expect(depthOf(raw)).toBeLessThanOrEqual(12);
        const issues: string[] = [];
        checkLinks(raw, `${preset.id}.${pageName}`, issues);
        expect(issues).toEqual([]);

        const serialized = JSON.stringify(raw);
        expect(serialized).not.toContain('"media":');
        expect(serialized).not.toContain('"url":');
      }
    }
  });

  it("keeps home themes valid HEX and accessible while only home carries a theme", () => {
    const themeKeys = ["primary", "accent", "background", "surface", "foreground"];
    for (const preset of extraPresets) {
      const theme = (preset.home as unknown as RawData).root?.props?.theme as Record<
        string,
        string
      >;
      expect(Object.keys(theme).sort()).toEqual([...themeKeys].sort());
      for (const key of themeKeys) {
        expect(theme[key]).toMatch(/^#[0-9a-fA-F]{6}$/);
      }
      expect(contrastRatio(theme.foreground, theme.background)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(theme.foreground, theme.surface)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(theme.primary, theme.background)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(theme.primary, theme.surface)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("passes the shared site-page schema for every preset page", () => {
    for (const preset of extraPresets) {
      for (const data of [preset.home, preset.product, preset.collection]) {
        expect(validateSitePageDraftData(data)).toEqual({ valid: true, issues: [] });
      }
    }
  });

  it("improves the legacy layout with richer content blocks", () => {
    const legacyHome = legacyLayoutPreset.home as unknown as RawData;
    const types = new Set(flattenBlocks(legacyHome).map((block) => block.type));

    for (const type of [
      "HeroSection",
      "BenefitsSection",
      "CategoryGrid",
      "ProductGrid",
      "StorySection",
      "TeamSection",
      "TestimonialsSection",
      "PolicySection",
      "FaqCategories",
      "ContactSection",
    ]) {
      expect(types.has(type)).toBe(true);
    }
  });
});
