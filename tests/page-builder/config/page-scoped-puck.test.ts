import { describe, expect, it } from "vitest";
import { getPuckBlockTypesForPage, getPuckConfigForPage, puckConfig, type PuckEditorPage } from "@/page-builder/config/puck.config";

const pages: PuckEditorPage[] = ["home", "product", "collection", "custom"];
const productOnly = ["ProductGallery", "ProductHeading", "ProductPrice", "ProductVariants", "ProductPurchase", "ProductDescription", "ProductSpecs", "ProductReviews", "ProductRelated"];

describe("page-scoped insertion palette", () => {
  it.each(pages)("keeps all legacy components registered but exposes only valid insertions on %s", (page) => {
    const config = getPuckConfigForPage(page);
    const visibleGroups = Object.entries(config.categories ?? {}).filter(([, category]) => category.visible !== false);
    expect(visibleGroups[0][0]).toBe("layout");
    if (page === "product" || page === "collection") expect(visibleGroups[1][0]).toBe(page);
    const visible = visibleGroups.flatMap(([, category]) => category.components ?? []);
    const matched = Object.values(config.categories ?? {}).flatMap((category) => category.components ?? []);
    expect(Object.keys(config.components).sort()).toEqual(Object.keys(puckConfig.components).sort());
    // Puck searches only unmatched component names for the fallback Other category.
    expect([...matched].sort()).toEqual(Object.keys(config.components).sort());
    expect(config.categories?.other?.visible).toBe(false);
    expect(config.categories?.banner?.components).toContain("SplitHeroSection");
    expect(config.categories?.catalog?.components).toContain("CategoryShowcase");
    expect([...visible].sort()).toEqual([...getPuckBlockTypesForPage(page)].sort());
    expect(visible).toContain("GridSection");
    expect(visible).toContain("RichTextSection");
    expect(visible.includes("CollectionListing")).toBe(page === "collection");
    for (const type of productOnly) {
      expect(visible.includes(type as (typeof visible)[number])).toBe(page === "product");
    }
    expect(config.components.ProductHeading.permissions?.insert).toBe(page === "product" ? undefined : false);
    expect(config.components.ProductHeading.permissions?.duplicate).toBe(page === "product" ? undefined : false);
    expect(config.components.CollectionListing.permissions?.insert).toBe(page === "collection" ? undefined : false);
    const grid = config.components.GridSection;
    const resolvePermissions = grid.resolvePermissions as unknown as ((
      data: { props: object },
      context: { permissions: { duplicate: boolean } },
    ) => { duplicate: boolean });
    expect(resolvePermissions({ props: { column1: [{ type: "ProductHeading", props: {} }] } }, { permissions: { duplicate: true } }).duplicate).toBe(page === "product");
    expect(resolvePermissions({ props: { column1: [{ type: "RichTextSection", props: {} }] } }, { permissions: { duplicate: true } }).duplicate).toBe(true);
    const gridFields = config.components.GridSection.fields as unknown as
      Record<string, { type: string; disallow?: string[] }>;
    for (const column of ["column1", "column2", "column3", "column4"]) {
      const disallowed = gridFields[column].disallow;
      expect(disallowed).toContain("GridSection");
      expect(disallowed?.includes("CollectionListing")).toBe(page !== "collection");
      for (const type of productOnly) {
        expect(disallowed?.includes(type)).toBe(page !== "product");
      }
    }
  });

  it("gives editable text blocks type-safe visual controls independent of semantic heading level", () => {
    const components = puckConfig.components as unknown as Record<string, {
      fields?: Record<string, { type: string; options?: { value: string }[] }>;
      defaultProps?: Record<string, unknown>;
    }>;
    for (const type of ["RichTextSection", "HeroSection", "PromoBanner", "SplitHeroSection", "ProductHeading"]) {
      const config = components[type];
      expect(config.fields?.headingLevel?.options?.map((option) => option.value)).toEqual(["auto", "h1", "h2", "h3", "h4"]);
      expect(config.fields?.headingSize?.options?.map((option) => option.value)).toEqual(["auto", "sm", "md", "lg", "xl"]);
      expect(config.defaultProps?.headingSize).toBe("auto");
      expect(config.fields?.headingWeight?.type).toBe("select");
    }
    for (const type of ["RichTextSection", "HeroSection", "SplitHeroSection"]) {
      const config = components[type];
      expect(config.fields?.bodySize?.type).toBe("select");
      expect(config.fields?.bodyWeight?.type).toBe("select");
      expect(config.fields?.textAlignment?.type).toBe("select");
    }
  });
});
