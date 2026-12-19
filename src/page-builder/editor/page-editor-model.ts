import type { PuckAction } from "@puckeditor/core";
import { EDITOR_VIEWPORTS } from "@/page-builder/editor/editor-viewports";
import type { EditorPreviewDevice, EditorSaveState } from "@/page-builder/editor/editor-types";
import type { LayoutSlugInfo } from "@/page-builder/layout-slugs";
import {
  formatSitePageIssueLocation,
  type SitePageIssue,
} from "@/page-builder/site-page-schema";
import { parseStorefrontTheme, type StorefrontTheme } from "@/page-builder/theme";
import type { SitePageData, SitePageRecord } from "@/page-builder/types";

export const SAVE_DEBOUNCE_MS = 1000;
export const MAX_VISIBLE_ISSUES = 5;

export const formatIssue = (issue: SitePageIssue) =>
  `${formatSitePageIssueLocation(issue.path)}: ${issue.message}`;

export const normalizeDraftTitle = (data: SitePageData, pageTitle: string): SitePageData => {
  const root =
    data.root && typeof data.root === "object" && !Array.isArray(data.root)
      ? (data.root as Record<string, unknown>)
      : {};
  const props =
    root.props && typeof root.props === "object" && !Array.isArray(root.props)
      ? (root.props as Record<string, unknown>)
      : {};
  const existingTitle = props.title;
  const hasExplicitTitle = typeof existingTitle === "string" && existingTitle.trim() !== "";
  const fallbackTitle = typeof pageTitle === "string" ? pageTitle : "";

  if (hasExplicitTitle || fallbackTitle.trim() === "") {
    return data;
  }

  return {
    ...data,
    root: {
      ...root,
      props: {
        ...props,
        title: fallbackTitle,
      },
    },
  } as SitePageData;
};

export const readDraftTheme = (data: SitePageData): StorefrontTheme | null =>
  parseStorefrontTheme(
    (data.root as unknown as { props?: { theme?: unknown } })?.props?.theme,
  );

export const VIEWPORT_WIDTH: Record<EditorPreviewDevice, 390 | 768 | 1280> = {
  mobile: 390,
  tablet: 768,
  desktop: 1280,
};

export const makeViewportAction = (width: 390 | 768 | 1280): PuckAction => ({
  type: "setUi",
  recordHistory: false,
  ui: {
    viewports: {
      current: { width, height: "auto" },
      controlsVisible: false,
      options: EDITOR_VIEWPORTS,
    },
  },
});

export const layoutTitle = (info: LayoutSlugInfo): string => {
  if (info.kind === "product-shop") {
    return "Bố cục sản phẩm cửa hàng";
  }
  if (info.kind === "product-category") {
    return `Bố cục sản phẩm theo danh mục #${info.categoryId ?? ""}`;
  }
  if (info.kind === "product-product") {
    return `Bố cục sản phẩm #${info.productId ?? ""}`;
  }
  return "Bố cục bộ sưu tập";
};

export const getPublishDisabledReason = (
  publishing: boolean,
  saveState: EditorSaveState,
): string | null =>
  publishing
    ? "Đang xuất bản trang."
    : saveState === "saving"
      ? "Đang lưu bản nháp. Vui lòng đợi."
      : saveState === "dirty"
        ? "Có thay đổi chưa lưu. Đợi tự lưu hoặc bấm Lưu nháp."
        : saveState === "invalid"
          ? "Bản nháp chưa hợp lệ. Sửa lỗi trước khi xuất bản."
          : saveState === "conflict"
            ? "Có xung đột phiên bản. Tải lại trước khi xuất bản."
            : saveState === "error"
              ? "Lưu nháp thất bại. Hãy lưu lại trước khi xuất bản."
              : saveState === "loading"
                ? "Đang tải trang."
                : null;

export const getSaveDisabledReason = (saveState: EditorSaveState): string | null =>
  saveState === "saving"
    ? "Đang lưu bản nháp. Vui lòng đợi."
    : saveState === "conflict"
      ? "Có xung đột phiên bản. Tải lại trước khi lưu."
      : null;

export const getEditorInfoNote = (page: SitePageRecord): string =>
  page.published_version
    ? "Chỉ nội dung đã xuất bản mới hiển thị trên storefront. Dấu ! đánh dấu thay đổi chưa xuất bản."
    : "Trang chưa từng xuất bản. Nội dung bên dưới sẽ được đưa lên storefront ở lần xuất bản đầu tiên.";
