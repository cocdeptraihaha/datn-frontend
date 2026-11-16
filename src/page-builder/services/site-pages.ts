import api from "@/lib/api";
import type { SitePageData } from "@/page-builder/types";

export type SitePageSummary = {
  slug: string;
  title: string;
  page_type: string;
  draft_version: number;
  published_version: number | null;
  published_at: string | null;
  updated_at: string | null;
};

export type AdminSitePage = SitePageSummary & {
  draft_data: SitePageData;
};

export type AccessContext = {
  tenant: string;
  role: string;
  permissions: string[];
};

export const isConflictError = (error: unknown): boolean =>
  (error as { response?: { status?: number } })?.response?.status === 409;

export async function fetchAccessContext(): Promise<AccessContext> {
  const res = await api.get<AccessContext>("/admin/access-context");

  return res.data;
}

export async function fetchSitePages(): Promise<SitePageSummary[]> {
  const res = await api.get<{ pages: SitePageSummary[] }>("/admin/site-pages");

  return res.data?.pages ?? [];
}

export async function fetchSitePage(slug: string): Promise<AdminSitePage> {
  const res = await api.get<{ page: AdminSitePage }>(`/admin/site-pages/${encodeURIComponent(slug)}`);

  return res.data.page;
}

export async function saveSitePageDraft(
  slug: string,
  data: SitePageData,
  expectedVersion: number,
  title?: string,
): Promise<AdminSitePage> {
  const res = await api.put<{ page: AdminSitePage }>(
    `/admin/site-pages/${encodeURIComponent(slug)}/draft`,
    {
      expected_version: expectedVersion,
      data,
      ...(title === undefined ? {} : { title }),
    },
  );

  return res.data.page;
}

export async function publishSitePage(slug: string, expectedVersion?: number): Promise<SitePageSummary> {
  const res = await api.post<{ page: SitePageSummary }>(
    `/admin/site-pages/${encodeURIComponent(slug)}/publish`,
    expectedVersion === undefined ? {} : { expected_version: expectedVersion },
  );

  return res.data.page;
}
