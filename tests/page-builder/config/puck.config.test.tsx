import { resolveAllData } from "@puckeditor/core/rsc";
import type { Config } from "@puckeditor/core";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Mock } from "vitest";
import api from "@/lib/api";
import type { CampaignSlide } from "@/page-builder/types";
import { mediaField, puckConfig } from "@/page-builder/config/puck.config";
import { sitePageRenderConfig } from "@/page-builder/config/render.config";

vi.mock("@/lib/api", () => ({
  default: { get: vi.fn() },
}));

const getRequest = api.get as unknown as Mock;

describe("mediaField", () => {
  beforeEach(() => {
    getRequest.mockReset();
  });

  it("loads media from the admin endpoint", async () => {
    getRequest.mockResolvedValue({
      data: {
        data: [
          {
            id: 1,
            url: "http://localhost:8000/storage/a.png",
            alt_text: "Ảnh A",
            path: "a.png",
            mime_type: "image/png",
          },
          {
            id: 2,
            url: "http://localhost:8000/storage/b.pdf",
            alt_text: "Tài liệu",
            path: "b.pdf",
            mime_type: "application/pdf",
          },
        ],
      },
    });

    const items = await mediaField.fetchList({ query: "" });

    expect(getRequest).toHaveBeenCalledWith(
      "/admin/media",
      expect.objectContaining({ params: expect.objectContaining({ per_page: 100 }) }),
    );
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({
      id: 1,
      label: "Ảnh A",
      url: "http://localhost:8000/storage/a.png",
    });
  });

  it("sends the search query to the media endpoint", async () => {
    getRequest.mockResolvedValue({
      data: {
        data: [
          { id: 2, url: "http://x/b.png", alt_text: null, path: "banner-hero.png", mime_type: "image/png" },
        ],
      },
    });

    const items = await mediaField.fetchList({ query: "banner" });

    expect(getRequest).toHaveBeenCalledWith(
      "/admin/media",
      expect.objectContaining({ params: expect.objectContaining({ search: "banner" }) }),
    );
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ id: 2, label: "banner-hero.png" });
  });
});

type FieldLike = {
  type?: string;
  label?: string;
  disallow?: string[];
  arrayFields?: Record<string, FieldLike>;
  objectFields?: Record<string, FieldLike>;
};

type ResolveResult = { props: Record<string, unknown> };
type GridSectionConfigLike = {
  label?: string;
  fields?: Record<string, FieldLike>;
  defaultProps?: Record<string, unknown>;
  resolveFields?: (data: { props: Record<string, unknown> }, params: { fields: Record<string, FieldLike> }) => Record<string, FieldLike>;
  resolveData?: (data: { props: Record<string, unknown> }, params: { trigger: string; lastData?: ResolveResult }) => ResolveResult;
};

const componentFields = puckConfig.components as unknown as Record<string, GridSectionConfigLike>;

const productDetailBlockTypes = [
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

describe("puckConfig blocks", () => {
  it("registers every new block", () => {
    for (const type of [
      "GridSection",
      "ProductSearch",
      "FaqSection",
      "ImageGallery",
      "PromoBanner",
      "IconCard",
    ]) {
      expect(componentFields[type]).toBeTruthy();
    }
  });

  it("declares named grid slots and rejects nested grids", () => {
    const gridFields = componentFields.GridSection.fields ?? {};

    for (const [index, column] of ["column1", "column2", "column3", "column4"].entries()) {
      expect(gridFields[column]?.type).toBe("slot");
      expect(gridFields[column]?.label).toBe(`Cột ${index + 1}`);
      expect(gridFields[column]?.disallow).toContain("GridSection");
    }
  });

  it("gives GridSection a useful Vietnamese label and isolated spans object fields", () => {
    const spans = componentFields.GridSection.fields?.spans;
    const renderComponents = sitePageRenderConfig.components as unknown as Record<
      string,
      GridSectionConfigLike
    >;
    const renderSpans = renderComponents.GridSection.fields?.spans;

    expect(componentFields.GridSection.label).toBe("Lưới bố cục nhiều cột");
    expect(spans?.type).toBe("object");
    expect(renderSpans?.type).toBe("object");

    for (const column of ["column1", "column2", "column3", "column4"]) {
      expect(spans?.objectFields?.[column]?.type).not.toBe("slot");
      expect(spans?.objectFields?.[column]?.type).toBe("object");
      expect(spans?.objectFields?.[column]?.objectFields?.desktop?.type).toBe("number");
      expect(renderSpans?.objectFields?.[column]?.type).toBe("object");
      expect(renderSpans?.objectFields?.[column]?.objectFields?.desktop?.type).toBe("number");
    }
  });

  it("replaces the preset and numeric spans controls with canvas controls hidden spans", () => {
    const grid = componentFields.GridSection;
    const fields = grid.fields ?? {};
    const resolveFields = grid.resolveFields as unknown as (
      data: { props: Record<string, unknown> },
      params: { fields: Record<string, FieldLike> },
    ) => Record<string, FieldLike>;

    expect(fields.preset).toBeUndefined();
    expect(Object.keys(fields).some((name) => name.startsWith("spans"))).toBe(true);
    expect(grid.defaultProps?.preset).toBe("halves");

    const resolved = resolveFields({ props: {} }, { fields });

    expect(resolved.spans).toBeUndefined();
    expect(resolved.preset).toBeUndefined();
    expect(resolved.gap?.type).toBe("select");
    expect(resolved.stickyColumn?.type).toBe("select");
    for (const column of ["column1", "column2", "column3", "column4"]) {
      expect(resolved[column]?.type).toBe("slot");
    }
  });

  it("walks spans through real Puck field resolution without treating columns as slots", async () => {
    const spans = { column1: { desktop: 4 }, column2: { desktop: 8 } };
    const data = {
      content: [
        {
          type: "GridSection",
          props: {
            id: "grid-1",
            preset: "halves",
            spans,
            column1: [],
            column2: [],
            column3: [],
            column4: [],
          },
        },
      ],
      root: { props: { title: "Trang" } },
      zones: {},
    };

    const editorResult = await resolveAllData(
      data as never,
      puckConfig as unknown as Config,
    );
    const renderResult = await resolveAllData(
      data as never,
      sitePageRenderConfig as unknown as Config,
    );

    expect(editorResult.content[0]?.props.spans).toEqual(spans);
    expect(renderResult.content[0]?.props.spans).toEqual(spans);
  });

  it("keeps content in later cells active when the preset shrinks", () => {
    const resolveData = componentFields.GridSection.resolveData;
    expect(resolveData).toBeTypeOf("function");

    const column1 = [{ type: "IconCard", props: { id: "card-1", title: "Thẻ 1" } }];
    const column4 = [{ type: "IconCard", props: { id: "card-4", title: "Thẻ 4" } }];
    const result = resolveData?.(
      { props: { preset: "one", column1, column4 } },
      { trigger: "replace" },
    );

    expect(result?.props.activeColumns).toBe(4);
    expect(result?.props.column1).toEqual(column1);
    expect(result?.props.column4).toEqual(column4);
  });

  it("exposes the icon image field on benefits and icon cards", () => {
    const benefitItems = componentFields.BenefitsSection.fields?.items;
    const iconCardFields = componentFields.IconCard.fields ?? {};

    expect(benefitItems?.arrayFields?.iconImage?.type).toBe("custom");
    expect(iconCardFields.iconImage?.type).toBe("custom");
  });

  it("adds shared block style controls and defaults to every product detail block", () => {
    for (const type of productDetailBlockTypes) {
      const fields = componentFields[type]?.fields ?? {};

      for (const key of ["spacing", "alignment", "size", "color", "visibility"]) {
        expect(fields[key], `${type}.${key}`).toBeTruthy();
      }

      expect(componentFields[type]?.defaultProps).toMatchObject({
        spacing: "none",
        alignment: "left",
        size: "md",
        color: "default",
        visibility: { mobile: true, tablet: true, desktop: true },
      });
    }
  });

  it("forwards block style props identically in editor and public render configs", () => {
    type RenderComponent = {
      render?: (props: Record<string, unknown>) => { props?: Record<string, unknown> } | null;
    };
    const editorComponents = puckConfig.components as unknown as Record<string, RenderComponent>;
    const renderComponents = sitePageRenderConfig.components as unknown as Record<
      string,
      RenderComponent
    >;
    const sample = {
      spacing: "lg",
      alignment: "right",
      size: "sm",
      color: "accent",
      visibility: { mobile: false, tablet: true, desktop: false },
    };

    for (const type of productDetailBlockTypes) {
      for (const components of [editorComponents, renderComponents]) {
        const element = components[type]?.render?.(sample);
        expect(element?.props, type).toMatchObject(sample);
      }
    }
  });

  it("offers AI gợi ý (semantic) as the default ProductRelated source while keeping legacy options", () => {
    const related = componentFields.ProductRelated;
    const sourceField = related.fields?.source as unknown as {
      options?: { label: string; value: string }[];
    };
    const limitField = related.fields?.limit as unknown as { min?: number; max?: number };

    expect(related.defaultProps?.source).toBe("semantic");
    expect(related.defaultProps?.limit).toBe(8);
    expect(sourceField?.options).toEqual(
      expect.arrayContaining([
        { label: "AI gợi ý", value: "semantic" },
        { label: "Liên quan theo danh mục", value: "related" },
        { label: "Cùng danh mục", value: "same_category" },
        { label: "Mới nhất", value: "latest" },
      ]),
    );
    expect(sourceField?.options?.some((option) => option.label === "Tương tự theo ngữ nghĩa")).toBe(
      false,
    );
    expect(limitField).toMatchObject({ min: 1, max: 24 });
  });

  it("offers stickyColumn on GridSection in both configs", () => {
    const editorField = componentFields.GridSection.fields?.stickyColumn;
    const renderComponents = sitePageRenderConfig.components as unknown as Record<
      string,
      GridSectionConfigLike
    >;
    const renderField = renderComponents.GridSection.fields?.stickyColumn;

    expect(editorField?.type).toBe("select");
    expect(renderField?.type).toBe("select");
    expect(JSON.stringify(editorField)).toContain("column2");
    expect(JSON.stringify(renderField)).toContain("column2");
  });

  it("registers the same component keys in the editor and public renderer configs", () => {
    expect(Object.keys(sitePageRenderConfig.components ?? {}).sort()).toEqual(
      Object.keys(puckConfig.components ?? {}).sort(),
    );
  });
});

describe("puckConfig categories", () => {
  it("makes Lưới bố cục the first category with only GridSection", () => {
    const entries = Object.entries(puckConfig.categories ?? {});

    expect(entries[0]?.[1]?.title).toBe("Lưới bố cục");
    expect(entries[0]?.[1]?.components).toEqual(["GridSection"]);
    expect(puckConfig.categories?.blocks?.components).not.toContain("GridSection");
  });

  it("does not duplicate categories or components across categories", () => {
    const titles: string[] = [];
    const placements = new Map<string, number>();

    for (const category of Object.values(puckConfig.categories ?? {})) {
      if (category.title) {
        titles.push(category.title);
      }
      for (const component of category.components ?? []) {
        placements.set(component, (placements.get(component) ?? 0) + 1);
      }
    }

    expect(new Set(titles).size).toBe(titles.length);
    expect([...placements.entries()].filter(([, count]) => count > 1)).toEqual([]);
    expect(placements.get("GridSection")).toBe(1);
  });

  it("places banner components in their own visible Banner category", () => {
    expect(puckConfig.categories?.banner?.components).toEqual(
      expect.arrayContaining(["HeroSection", "PromoBanner", "CampaignBanner"]),
    );
    expect(puckConfig.categories?.content?.components).not.toEqual(
      expect.arrayContaining(["HeroSection", "PromoBanner", "CampaignBanner"]),
    );
  });
});

describe("CampaignBanner resolveData", () => {
  type SlideData = { props: { slides: CampaignSlide[] } };
  type ResolveParams = { trigger: string; lastData?: SlideData };
  type ResolveDataFn = (data: SlideData, params: ResolveParams) => SlideData;

  const campaignConfig = (puckConfig.components as unknown as Record<string, { resolveData?: ResolveDataFn }>).CampaignBanner;

  const dataWithSlide = (slide: CampaignSlide) => ({
    props: { slides: [slide] },
  });

  function requireResolver<T>(resolver: T | undefined): T {
    if (!resolver) {
      throw new Error("CampaignBanner resolveData is required");
    }
    return resolver;
  }

  const resolve = (data: SlideData, trigger: string, lastData?: SlideData): SlideData =>
    requireResolver(campaignConfig.resolveData)(data, { trigger, lastData });

  it("seeds template defaults when a slide is inserted", () => {
    const data = dataWithSlide({ id: "s1", preset: "discount" });
    const result = resolve(data, "insert");
    expect(result.props.slides[0].title).toBe("Ưu đãi đến 50%");
  });

  it("does not mutate saved data on load", () => {
    const data = dataWithSlide({ id: "s1", preset: "discount", title: "" });
    const result = resolve(data, "load");
    expect(result.props.slides[0].title).toBe("");
  });

  it("switches template defaults when preset changes", () => {
    const lastData = dataWithSlide({ id: "s1", preset: "discount", title: "Ưu đãi đến 50%" });
    const data = dataWithSlide({ id: "s1", preset: "new", title: "Ưu đãi đến 50%" });
    const result = resolve(data, "replace", lastData);
    expect(result.props.slides[0].title).toBe("Bộ sưu tập mới");
  });

  it("preserves manually entered values when preset changes", () => {
    const lastData = dataWithSlide({ id: "s1", preset: "discount", title: "Ưu đãi đến 50%" });
    const data = dataWithSlide({ id: "s1", preset: "new", title: "Tiêu đề tùy chỉnh" });
    const result = resolve(data, "replace", lastData);
    expect(result.props.slides[0].title).toBe("Tiêu đề tùy chỉnh");
  });

  it("does not repopulate a deliberately cleared field in an unchanged preset", () => {
    const lastData = dataWithSlide({ id: "s1", preset: "discount", title: "Ưu đãi đến 50%" });
    const data = dataWithSlide({ id: "s1", preset: "discount", title: "" });
    const result = resolve(data, "replace", lastData);
    expect(result.props.slides[0].title).toBe("");
  });
});