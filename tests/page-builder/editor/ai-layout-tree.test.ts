import { describe, expect, it } from "vitest";
import {
  aiLayoutActionsForPage,
  buildAiLayoutChange,
  buildAiLayoutContext,
  type AiLayoutResponse,
} from "@/page-builder/editor/ai-layout-model";
import type { SitePageData } from "@/page-builder/types";

const draft = {
  content: [
    {
      type: "GridSection",
      props: {
        id: "grid",
        preset: "halves",
        column1: [
          { type: "RichTextSection", props: { id: "text-a", title: "Giới thiệu", content: "Bản gốc", headingLevel: "h3", headingSize: "lg" } },
          { type: "ImageSection", props: { id: "image-b", caption: "Ảnh", image: null } },
        ],
        column2: [{ type: "CategoryGrid", props: { id: "catalog", title: "Danh mục", limit: 6 } }],
      },
    },
    { type: "CollectionListing", props: { id: "listing", title: "Duyệt sản phẩm" } },
    { type: "ProductHeading", props: { id: "legacy-product-heading" } },
  ],
  root: { props: {} },
  zones: {
    "legacy-owner:zone": [{ type: "IconCard", props: { id: "zone-icon", title: "Cam kết", description: "Email example@test.com" } }],
  },
} as unknown as SitePageData;

const result = (ids: string[]): AiLayoutResponse => {
  const nodes = buildAiLayoutContext(draft).nodes;
  return {
    action: "reorder",
    colors: null,
    sections: ids.map((id) => ({
      id,
      type: nodes.find((node) => node.id === id)?.type ?? "RichTextSection",
      title: null,
      subtitle: null,
      cta: null,
      media_id: null,
    })),
  };
};

const apply = (ids: string[]) => buildAiLayoutChange({
  action: "reorder",
  baseData: draft,
  page: "collection",
  response: result(ids),
  selectedMediaIds: [],
  mediaLibrary: [],
});

describe("Puck full-tree AI contract", () => {
  it("sends every actual root, grid child and legacy zone with exact IDs and safe bounded metadata", () => {
    const context = buildAiLayoutContext(draft);
    expect(context.nodes.map(({ id, parent, slot }) => [id, parent, slot])).toEqual([
      ["grid", null, undefined],
      ["text-a", 0, "column1"],
      ["image-b", 0, "column1"],
      ["catalog", 0, "column2"],
      ["listing", null, undefined],
      ["legacy-product-heading", null, undefined],
      ["zone-icon", null, "legacy-zone-1"],
    ]);
    expect(context.nodes[1]).toMatchObject({ headingLevel: "h3", headingSize: "lg", description: "Bản gốc" });
    expect(JSON.stringify(context)).not.toContain("example@test.com");
    expect(JSON.stringify(context)).not.toContain("legacy-owner:zone");
  });

  it("reorders root and sibling blocks inside grids without touching IDs, content, typography, columns or legacy zones", () => {
    const expected = ["listing", "grid", "image-b", "text-a", "catalog", "legacy-product-heading", "zone-icon"];
    const before = JSON.stringify(draft);
    const change = apply(expected);
    expect(change.changed).toBe(true);
    expect(buildAiLayoutContext(change.data).nodes.map((node) => node.id)).toEqual(expected);
    const newGrid = change.data.content[1].props as Record<string, unknown>;
    expect(newGrid.column1).toEqual([...(draft.content[0].props as { column1: unknown[] }).column1].reverse());
    expect(newGrid.column2).toEqual((draft.content[0].props as { column2: unknown[] }).column2);
    expect(change.data.zones).toEqual(draft.zones);
    expect(JSON.stringify(draft)).toBe(before);
  });

  it("rejects cross-column, missing, duplicate and unknown IDs or changed block types", () => {
    expect(() => apply(["listing", "grid", "catalog", "image-b", "text-a", "legacy-product-heading", "zone-icon"])).toThrow(/cùng cột/);
    expect(() => apply(["listing", "grid", "image-b", "text-a", "catalog", "zone-icon"])).toThrow();
    expect(() => apply(["listing", "grid", "image-b", "image-b", "catalog", "legacy-product-heading", "zone-icon"])).toThrow();
    expect(() => apply(["listing", "grid", "image-b", "unknown", "catalog", "legacy-product-heading", "zone-icon"])).toThrow();
    const response = result(["listing", "grid", "image-b", "text-a", "catalog", "legacy-product-heading", "zone-icon"]);
    response.sections[2].type = "ProductPurchase";
    expect(() => buildAiLayoutChange({ action: "reorder", baseData: draft, page: "collection", response, selectedMediaIds: [], mediaLibrary: [] })).toThrow();
  });

  it("only applies the shared palette on Home and keeps other existing theme values", () => {
    for (const page of ["collection", "product", "custom"] as const) {
      expect(aiLayoutActionsForPage(page)).not.toContain("colors");
      expect(() => buildAiLayoutChange({
        action: "colors", page, baseData: draft,
        response: { action: "colors", sections: [], colors: { primary: "#225544", background: "#FFFFFF", foreground: "#112233" } },
        selectedMediaIds: [], mediaLibrary: [],
      })).toThrow(/trang chủ/);
    }
    expect(aiLayoutActionsForPage("home")).toContain("colors");
    const home = {
      content: [], root: { props: { theme: { primary: "#000000", accent: "#ABCDEF", surface: "#EEEEEE" } } },
    } as SitePageData;
    const changed = buildAiLayoutChange({
      action: "colors", page: "home", baseData: home,
      response: { action: "colors", sections: [], colors: { primary: "#225544", background: "#FFFFFF", foreground: "#112233" } },
      selectedMediaIds: [], mediaLibrary: [],
    });
    expect(changed.data.root?.props?.theme).toMatchObject({
      primary: "#225544", foreground: "#112233", background: "#FFFFFF", accent: "#ABCDEF", surface: "#EEEEEE",
    });
  });

  it("keeps old root-only reorder responses compatible without losing the subtree", () => {
    const change = apply(["listing", "legacy-product-heading", "grid"]);
    expect(change.data.content[2]).toEqual(draft.content[0]);
    expect(change.data.zones).toEqual(draft.zones);
  });

  it("rejects duplicate IDs, sets stable synthetic IDs for legacy children, and does not mutate the draft", () => {
    const legacy = {
      content: [{ type: "GridSection", props: { id: "grid", column1: [{ type: "RichTextSection", props: { title: "Legacy" } }] } }],
      root: { props: {} },
    } as unknown as SitePageData;
    const before = JSON.stringify(legacy);
    const first = buildAiLayoutContext(legacy);
    expect(first.nodes[1].id).toMatch(/^ai-context-/);
    expect(buildAiLayoutContext(legacy)).toEqual(first);
    expect(JSON.stringify(legacy)).toBe(before);
    const duplicate = {
      ...legacy,
      content: [{ type: "GridSection", props: { id: "grid", column1: [{ type: "RichTextSection", props: { id: "grid" } }] } }],
    } as unknown as SitePageData;
    expect(() => buildAiLayoutContext(duplicate)).toThrow(/trùng/);
  });
});


it("formats factual color and reordered layout proposals without altering draft actions", () => {
  const reordered = apply(["listing", "grid", "image-b", "text-a", "catalog", "legacy-product-heading", "zone-icon"]);
  expect(reordered.summary).toContain("Đổi vị trí Danh sách bộ sưu tập “Duyệt sản phẩm” trong trang: 2 → 1.");
  expect(reordered.summary).toContain("Đổi vị trí Ảnh trong cột 1 của Lưới bố cục: 2 → 1.");
  expect(reordered.summary).not.toContain("Cam kết");
  expect(reordered.summary).toContain("\n\nGiữ nguyên cột, liên kết và nội dung.");
  const unchanged = apply(["grid", "text-a", "image-b", "catalog", "listing", "legacy-product-heading", "zone-icon"]);
  expect(unchanged.changed).toBe(false);
  expect(unchanged.summary).toBe("Không có thay đổi.");
  const colors = buildAiLayoutChange({
    action: "colors", page: "home", baseData: { root: { props: {} }, content: [], zones: {} },
    response: { action: "colors", sections: [], colors: { primary: "#112233", background: "#EFEFEF", foreground: "#111111" } },
    selectedMediaIds: [], mediaLibrary: [],
  });
  expect(colors.summary).toBe("Đổi màu trang:\n1. Màu chính: #112233\n2. Màu nền: #EFEFEF\n3. Màu chữ: #111111");
  expect(colors.changed).toBe(true);
});
