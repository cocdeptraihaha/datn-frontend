import type { SitePageSummary } from "@/page-builder/services/site-pages";

export const HOME_SLUG = "home";
export const PRODUCT_DETAIL_TITLE = "Trang chi tiết sản phẩm";

export const typeLabels: Record<string, string> = {
  home: "Trang chủ",
  content: "Nội dung",
  policy: "Chính sách",
  product: "Bố cục sản phẩm",
  collection: "Bố cục bộ sưu tập",
};

export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export type PickOption = { id: number; name: string };

export const summarizeCreated = (
  input: { slug: string; title: string; page_type: string },
  result?: Partial<SitePageSummary> | null,
): SitePageSummary => ({
  slug: result?.slug ?? input.slug,
  title: result?.title ?? input.title,
  page_type: result?.page_type ?? input.page_type,
  draft_version: result?.draft_version ?? 1,
  published_version: result?.published_version ?? null,
  published_at: result?.published_at ?? null,
  updated_at: result?.updated_at ?? null,
  has_unpublished_changes: result?.has_unpublished_changes ?? true,
});
