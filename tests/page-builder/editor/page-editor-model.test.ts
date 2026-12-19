import { describe, expect, it } from "vitest";
import type { EditorSaveState } from "@/page-builder/editor/editor-types";
import {
  MAX_VISIBLE_ISSUES,
  VIEWPORT_WIDTH,
  formatIssue,
  getEditorInfoNote,
  getPublishDisabledReason,
  getSaveDisabledReason,
  layoutTitle,
  makeViewportAction,
  normalizeDraftTitle,
  readDraftTheme,
} from "@/page-builder/editor/page-editor-model";
import type { SitePageData, SitePageRecord } from "@/page-builder/types";

const draft = (props: Record<string, unknown>, content: Array<{ type: string; props?: Record<string, unknown> }> = []): SitePageData =>
  ({ content, root: { props } }) as SitePageData;

const page = (overrides: Partial<SitePageRecord> = {}): SitePageRecord =>
  ({
    slug: "about",
    title: "Giới thiệu",
    page_type: "content",
    draft_data: draft({ title: "Giới thiệu" }),
    draft_version: 1,
    published_version: null,
    published_at: null,
    updated_at: null,
    ...overrides,
  }) as SitePageRecord;

describe("page editor model", () => {
  it("only injects the saved title when the draft title is blank", () => {
    const blank = draft({});
    const explicit = draft({ title: "   " });
    const custom = draft({ title: "Tiêu đề riêng" });

    expect(normalizeDraftTitle(blank, "Giới thiệu")).toEqual(draft({ title: "Giới thiệu" }));
    expect(normalizeDraftTitle(explicit, "Giới thiệu")).toEqual(draft({ title: "Giới thiệu" }));
    expect(normalizeDraftTitle(custom, "Giới thiệu")).toBe(custom);
    expect(normalizeDraftTitle(blank, "  ")).toBe(blank);
  });

  it("reads only valid storefront themes from draft root props", () => {
    expect(readDraftTheme(draft({ theme: { primary: "#047857" } }))).toEqual({ primary: "#047857" });
    expect(readDraftTheme(draft({ theme: { primary: "bad" } }))).toBeNull();
    expect(readDraftTheme(draft({}))).toBeNull();
  });

  it("maps reserved layout slugs to Vietnamese editor titles", () => {
    expect(layoutTitle({ kind: "product-shop", pageType: "product" })).toBe("Bố cục sản phẩm cửa hàng");
    expect(layoutTitle({ kind: "product-category", pageType: "product", categoryId: 4 })).toBe(
      "Bố cục sản phẩm theo danh mục #4",
    );
    expect(layoutTitle({ kind: "product-product", pageType: "product", productId: 10 })).toBe(
      "Bố cục sản phẩm #10",
    );
    expect(layoutTitle({ kind: "collection", pageType: "collection" })).toBe("Bố cục bộ sưu tập");
  });

  it("builds viewport actions for mobile, tablet and desktop", () => {
    expect(VIEWPORT_WIDTH).toEqual({ mobile: 390, tablet: 768, desktop: 1280 });
    expect(makeViewportAction(390)).toMatchObject({
      type: "setUi",
      recordHistory: false,
      ui: { viewports: { current: { width: 390, height: "auto" } } },
    });
  });

  it("explains disabled save and publish states", () => {
    const states: EditorSaveState[] = ["loading", "saved", "dirty", "saving", "error", "conflict", "invalid"];

    expect(getSaveDisabledReason("saving")).toContain("Đang lưu");
    expect(getSaveDisabledReason("conflict")).toContain("xung đột");
    expect(getSaveDisabledReason("saved")).toBeNull();
    expect(getPublishDisabledReason(true, "saved")).toBe("Đang xuất bản trang.");
    expect(getPublishDisabledReason(false, "saved")).toBeNull();
    for (const state of states.filter((item) => item !== "saved")) {
      expect(getPublishDisabledReason(false, state)).toBeTruthy();
    }
  });

  it("formats issue locations and explains publication state", () => {
    expect(formatIssue({ path: ["content", 0], message: "Thiếu tiêu đề" })).toContain("Thiếu tiêu đề");
    expect(MAX_VISIBLE_ISSUES).toBe(5);
    expect(getEditorInfoNote(page({ published_version: 2 }))).toContain("Chỉ nội dung đã xuất bản");
    expect(getEditorInfoNote(page({ published_version: null }))).toContain("Trang chưa từng xuất bản");
  });
});
