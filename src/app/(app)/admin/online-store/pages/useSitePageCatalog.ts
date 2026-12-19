"use client";

import { useCallback, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { sitePagesQueryOptions } from "@/features/admin/queries";
import { useAdminAccess } from "@/components/admin/AdminAccessProvider";
import { isLayoutSlug } from "@/page-builder/layout-slugs";
import type { SitePageSummary } from "@/page-builder/services/site-pages";

export function useSitePageCatalog() {
  const { can, loading: accessLoading } = useAdminAccess();
  const hasAccess = can("site_pages.manage");

  const pagesQuery = useQuery({
    ...sitePagesQueryOptions,
    enabled: !accessLoading && hasAccess,
  });

  const rawPages = pagesQuery.data;
  const loading = pagesQuery.isLoading;
  const error = pagesQuery.isError ? "Không tải được danh sách trang." : null;
  const refetch = pagesQuery.refetch;

  const [createdPages, setCreatedPages] = useState<SitePageSummary[]>([]);

  const addCreatedPage = useCallback((page: SitePageSummary) => {
    setCreatedPages((current) =>
      current.some((item) => item.slug === page.slug) ? current : [...current, page],
    );
  }, []);

  const upsertCreatedPage = useCallback((page: SitePageSummary) => {
    setCreatedPages((current) => [
      page,
      ...current.filter((item) => item.slug !== page.slug),
    ]);
  }, []);

  const combinedPages = useMemo(() => {
    const pages = (rawPages ?? []) as SitePageSummary[];
    const existing = new Set(pages.map((page) => page.slug));
    return [...pages, ...createdPages.filter((page) => !existing.has(page.slug))];
  }, [createdPages, rawPages]);

  const pageBySlug = useMemo(
    () => new Map(combinedPages.map((page) => [page.slug, page])),
    [combinedPages],
  );

  const layoutPages = useMemo(
    () => combinedPages.filter((page) => isLayoutSlug(page.slug)),
    [combinedPages],
  );

  return {
    accessLoading,
    hasAccess,
    loading,
    error,
    combinedPages,
    pageBySlug,
    layoutPages,
    refetch,
    addCreatedPage,
    upsertCreatedPage,
  };
}
