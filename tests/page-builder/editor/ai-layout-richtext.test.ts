import { describe, expect, it } from "vitest";
import {
  AI_LAYOUT_MAX_PROMPT,
  AI_LAYOUT_MAX_RICH_TEXT_BODY,
  AI_LAYOUT_MAX_SUBTITLE,
  AI_LAYOUT_MAX_TITLE,
  buildAiLayoutChange,
  buildAiLayoutContext,
  parseAiLayoutResponse,
  type AiLayoutPage,
  type AiLayoutSection,
  type AiLayoutAction,
} from "@/page-builder/editor/ai-layout-model";
import type { SitePageData } from "@/page-builder/types";

const draft = {
  root: { props: {} },
  content: [
    { type: "GridSection", props: { id: "grid", preset: "halves", column1: [
      { type: "RichTextSection", props: { id: "nested", title: "Cũ", content: "Nội dung cũ", headingLevel: "h3", headingSize: "lg", bodyWeight: "medium" } },
      { type: "ImageSection", props: { id: "image", image: null, caption: "Ảnh cũ" } },
    ], column2: [{ type: "RichTextSection", props: { id: "untouched", title: "Giữ nguyên", content: "Nội dung khác", headingLevel: "h4" } }], column3: [], column4: [] } },
    { type: "RichTextSection", props: { id: "root-text", title: "Khối cuối", content: "Văn bản hiện tại" } },
  ],
  zones: { "legacy:test": [{ type: "RichTextSection", props: { id: "legacy", title: "Cũ", content: "Giữ thân bài" } }] },
} as unknown as SitePageData;

const rich = (override: Partial<AiLayoutSection> = {}): AiLayoutSection => ({
  id: null, type: "RichTextSection", title: "Chào mừng bạn",
  subtitle: "Khám phá sản phẩm.\n\nTìm lựa chọn phù hợp.",
  cta: null, media_id: null, ...override,
});
const refs = [
  rich({ id: "grid", type: "GridSection", title: null, subtitle: null }),
  rich({ id: "root-text", title: null, subtitle: null }),
];

const apply = (action: AiLayoutAction, sections: AiLayoutSection[], page: AiLayoutPage = "home", baseData = draft) =>
  buildAiLayoutChange({ action, page, baseData, response: { action, sections, colors: null }, selectedMediaIds: [], mediaLibrary: [] });

describe("Puck AI Văn bản", () => {
  it.each(["home", "product", "collection", "custom"] as const)("adds a real heading and body on %s while retaining all prior blocks", (page) => {
    const snapshot = JSON.stringify(draft);
    const change = apply("create", [refs[0], rich(), refs[1]], page);
    expect(change.changed).toBe(true);
    expect(change.data.content[0]).toEqual(draft.content[0]);
    expect(change.data.content[2]).toEqual(draft.content[1]);
    expect(change.data.zones).toEqual(draft.zones);
    expect(change.data.content[1]).toMatchObject({ type: "RichTextSection", props: {
      title: rich().title, content: rich().subtitle, headingLevel: "h2",
    } });
    expect(change.summary).toContain("Thêm Văn bản “Chào mừng bạn” ở vị trí 2 trên trang.");
    expect(change.summary).toContain("Nội dung: “Khám phá sản phẩm. Tìm lựa chọn phù hợp.”");
    expect(change.summary).not.toContain("Bỏ ");
    expect(change.addedIds).toHaveLength(1);
    expect(change.data.content[1].props.id).toBe(change.addedIds[0]);
    expect(JSON.stringify(draft)).toBe(snapshot);
  });

  it("supports a body without placeholder heading and a text block nested in a newly created grid", () => {
    const bodyOnly = rich({ title: null });
    const plain = apply("create", [...refs, bodyOnly]);
    expect(plain.data.content[2].props).toMatchObject({ title: "", content: bodyOnly.subtitle });
    const grid = rich({ type: "GridSection", title: null, subtitle: null, columns: [[bodyOnly]] });
    const merged = apply("create", [...refs, grid]);
    expect(merged.data.content[2]).toMatchObject({ type: "GridSection", props: {
      column1: [{ type: "RichTextSection", props: { title: "", content: bodyOnly.subtitle } }],
    } });
  });

  it("describes actual redesign steps including removed roots, new blocks, and nested grid leaves", () => {
    const hero = rich({ type: "HeroSection", title: "Chào khách mới", subtitle: "Khám phá bộ sưu tập.", cta: "Xem ngay" });
    const grid = rich({ type: "GridSection", title: null, subtitle: null, columns: [[rich({ title: null })]] });
    const change = apply("create", [hero, grid], "custom");
    expect(change.summary).toContain("1. Bỏ Lưới bố cục ở vị trí 1");
    expect(change.summary).toContain("2. Bỏ Văn bản “Khối cuối” ở vị trí 2");
    expect(change.summary).toContain("Thêm Hero “Chào khách mới” ở vị trí 1 trên trang.");
    expect(change.summary).toContain("Nút: “Xem ngay”");
    expect(change.summary).toContain("Thêm Lưới bố cục ở vị trí 2 trên trang.");
    expect(change.summary).toContain("Thêm Văn bản ở vị trí 2 trên trang, cột 1, vị trí 1");
    expect(change.data.content.map((block) => block.type)).toEqual(["HeroSection", "GridSection"]);
    expect(change.data.zones).toEqual(draft.zones);
  });

  it("does not claim changes for identical text and rejects different response action", () => {
    const unchanged = apply("copy", [rich({ id: "nested", title: "Cũ", subtitle: "Nội dung cũ" })]);
    expect(unchanged.changed).toBe(false);
    expect(unchanged.summary).toBe("Không có nội dung chữ nào thay đổi.");
    expect(() => buildAiLayoutChange({ action: "copy", baseData: draft, response: { action: "create", sections: [rich()], colors: null }, selectedMediaIds: [], mediaLibrary: [] })).toThrow(/không khớp thao tác/);
  });

  it("rejects incomplete or reordered text-add plans even on home/custom, and rejects unsupported creation types", () => {
    expect(() => apply("create", [rich()], "custom")).toThrow(/giữ nguyên/);
    expect(() => apply("create", [refs[1], refs[0], rich()], "home")).toThrow(/giữ nguyên/);
    expect(() => apply("create", [...refs, rich({ type: "ProductPurchase" })], "custom")).toThrow(/không hỗ trợ/);
  });

  it("copies only intended nested or legacy text fields, preserves identity and typography and does not mutate", () => {
    const before = JSON.stringify(draft);
    const changed = apply("copy", [
      rich({ id: "nested", title: null }),
      rich({ id: "legacy", title: "Tiêu đề mới", subtitle: null }),
    ], "collection");
    const originalGrid = draft.content[0].props as { column1: unknown[]; column2: unknown[] };
    const changedGrid = changed.data.content[0].props as { column1: unknown[]; column2: unknown[] };
    expect(changedGrid.column1[0]).toMatchObject({ type: "RichTextSection", props: {
      id: "nested", title: "Cũ", content: rich().subtitle, headingLevel: "h3", headingSize: "lg", bodyWeight: "medium",
    } });
    expect(changedGrid.column1[1]).toBe(originalGrid.column1[1]);
    expect(changedGrid.column2).toBe(originalGrid.column2);
    expect(changed.data.content[1]).toBe(draft.content[1]);
    expect(changed.data.zones).toMatchObject({ "legacy:test": [
      { type: "RichTextSection", props: { id: "legacy", title: "Tiêu đề mới", content: "Giữ thân bài" } },
    ] });
    expect(buildAiLayoutContext(changed.data).nodes.map(({ id, parent, slot }) => ({ id, parent, slot })))
      .toEqual(buildAiLayoutContext(draft).nodes.map(({ id, parent, slot }) => ({ id, parent, slot })));
    expect(changed.summary).toContain("1. Cập nhật Văn bản “Cũ” tại vị trí 1 trong cột 1 của Lưới bố cục. Nội dung mới: “Khám phá sản phẩm. Tìm lựa chọn phù hợp.”");
    expect(changed.summary).toContain("2. Cập nhật Văn bản “Cũ” tại vị trí 1 trong nhóm bố cục cũ 1. Tiêu đề mới: “Tiêu đề mới”");
    expect(changed.summary).not.toContain("Nội dung khác");
    expect(changed.addedIds).toHaveLength(0);
    expect(JSON.stringify(draft)).toBe(before);
  });

  it("fails closed for missing/wrong IDs, unsafe markup, missing body, overlength or forbidden extra fields", () => {
    for (const section of [
      rich({ id: "unknown" }), rich({ id: "nested", type: "HeroSection" }), rich({ id: "image", type: "ImageSection" }),
      rich({ id: "nested", title: null, subtitle: null }), rich({ id: "nested", subtitle: "<script>alert(1)</script>" }),
      rich({ id: "nested", media_id: 2 }),
    ]) expect(() => apply("copy", [section])).toThrow();
    for (const section of [rich({ subtitle: null }), rich({ subtitle: "ắ".repeat(3001) }), rich({ cta: "Mua ngay" }), rich({ subtitle: "<img src=x onerror=alert(1)>" })]) {
      expect(() => apply("create", [...refs, section])).toThrow();
    }
    expect(() => parseAiLayoutResponse({ data: { action: "create", colors: null, sections: [rich({ subtitle: "<script>alert(1)</script>" })] } })).toThrow();
    expect(() => apply("copy", [rich({ id: "nested" }), rich({ id: "nested" })])).toThrow();
  });
});


it("matches the new Puck prompt/body limits while keeping heading and other block limits", () => {
  expect(AI_LAYOUT_MAX_PROMPT).toBe(2000);
  expect(AI_LAYOUT_MAX_RICH_TEXT_BODY).toBe(3000);
  expect(AI_LAYOUT_MAX_TITLE).toBe(255);
  expect(AI_LAYOUT_MAX_SUBTITLE).toBe(1000); // prior non-RichText parser guard
  const bodyPrefix = "Giới thiệu cửa hàng.\n\n";
  const body = bodyPrefix + "ắ".repeat(3000 - bodyPrefix.length);
  const heading = "ế".repeat(255);
  const text = rich({ title: heading, subtitle: body });
  const parsed = parseAiLayoutResponse({ data: { action: "create", colors: null, sections: [...refs, text] } });
  expect(parsed.sections[2].subtitle).toBe(body);
  const created = apply("create", parsed.sections);
  expect(created.data.content[2].props).toMatchObject({ title: heading, content: body });
  const fullContext = buildAiLayoutContext(created.data);
  expect(fullContext.nodes.find((node) => node.id === created.addedIds[0])?.description).toBe(body);
  const copied = apply("copy", [rich({ id: "nested", title: null, subtitle: body })]);
  expect(buildAiLayoutContext(copied.data).nodes.find((node) => node.id === "nested")?.description).toBe(body);
  expect(() => apply("copy", [rich({ id: "nested", subtitle: body + "ắ" })])).toThrow(/3000/);
  expect(() => apply("create", [...refs, rich({ subtitle: body + "ắ" })])).toThrow(/3000/);
  expect(() => apply("create", [...refs, rich({ title: heading + "ế" })])).toThrow(/255/);
  expect(() => parseAiLayoutResponse({ data: { action: "create", colors: null, sections: [rich({ subtitle: body + "ắ" })] } })).toThrow(/3000/);
  // Pasted existing unsafe data is not moved into the model context, including
  // sensitive phrases split across line breaks.
  const unsafe = { root: { props: {} }, content: [
    { type: "RichTextSection", props: { id: "unsafe", content: "api\nkey: thử" } },
    { type: "HeroSection", props: { id: "hero", description: "ắ".repeat(1001) } },
  ], zones: {} } as unknown as SitePageData;
  expect(buildAiLayoutContext(unsafe).nodes[0].description).toBeUndefined();
  expect(buildAiLayoutContext(unsafe).nodes[1].description).toHaveLength(1000);
});
