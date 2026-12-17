import api from "@/lib/api";
import { unwrapData, unwrapList } from "@/lib/apiEnvelope";
import type {
  SitePageChange,
  SitePageData,
  SitePagePageType,
  SitePageVersion,
} from "@/page-builder/types";

export {
  COLLECTION_LAYOUT_SLUG,
  PRODUCT_LAYOUT_SLUG,
  isLayoutSlug,
  parseLayoutSlug,
  productCategoryLayoutSlug,
  productProductLayoutSlug,
  type LayoutSlugInfo,
} from "@/page-builder/layout-slugs";

export type SitePageSummary = {
  slug: string;
  title: string;
  page_type: string;
  draft_version: number;
  published_version: number | null;
  published_at: string | null;
  updated_at: string | null;
  has_unpublished_changes: boolean;
};

export type AdminSitePage = SitePageSummary & {
  draft_data: SitePageData;
  unpublished_changes: SitePageChange[];
};

export type AccessContext = {
  tenant: string;
  role: string;
  permissions: string[];
};

export const isConflictError = (error: unknown): boolean =>
  (error as { response?: { status?: number } })?.response?.status === 409;

export async function fetchAccessContext(): Promise<AccessContext> {
  const res = await api.get("/admin/access-context");

  return unwrapData<AccessContext>(res.data);
}

export async function fetchSitePages(): Promise<SitePageSummary[]> {
  const res = await api.get("/admin/site-pages");

  return unwrapList<SitePageSummary>(res.data);
}

export async function fetchSitePage(slug: string): Promise<AdminSitePage> {
  const res = await api.get(`/admin/site-pages/${encodeURIComponent(slug)}`);

  return unwrapData<AdminSitePage>(res.data);
}

export async function saveSitePageDraft(
  slug: string,
  data: SitePageData,
  expectedVersion: number,
  title?: string,
): Promise<AdminSitePage> {
  const res = await api.put(`/admin/site-pages/${encodeURIComponent(slug)}/draft`, {
    expected_version: expectedVersion,
    data,
    ...(title === undefined ? {} : { title }),
  });

  return unwrapData<AdminSitePage>(res.data);
}

export async function publishSitePage(slug: string, expectedVersion?: number): Promise<SitePageSummary> {
  const res = await api.post(
    `/admin/site-pages/${encodeURIComponent(slug)}/publish`,
    expectedVersion === undefined ? {} : { expected_version: expectedVersion },
  );

  return unwrapData<SitePageSummary>(res.data);
}

export type CreateSitePageInput = {
  slug: string;
  title: string;
  page_type: SitePagePageType;
};

export async function createSitePage(input: CreateSitePageInput): Promise<AdminSitePage> {
  const res = await api.post("/admin/site-pages", input);

  return unwrapData<AdminSitePage>(res.data);
}

export async function fetchSitePageVersions(slug: string): Promise<SitePageVersion[]> {
  const res = await api.get(`/admin/site-pages/${encodeURIComponent(slug)}/versions`);

  return unwrapList<SitePageVersion>(res.data);
}

export async function restoreSitePageVersion(
  slug: string,
  version: number,
  expectedVersion: number,
): Promise<AdminSitePage | undefined> {
  const res = await api.post(
    `/admin/site-pages/${encodeURIComponent(slug)}/versions/${version}/restore`,
    { expected_version: expectedVersion },
  );

  return unwrapData<AdminSitePage | undefined>(res.data);
}
