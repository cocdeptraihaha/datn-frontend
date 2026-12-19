"use client";

import { useCallback, useEffect, useState, type Dispatch, type SetStateAction } from "react";
import { toast } from "sonner";
import { layoutTitle } from "@/page-builder/editor/page-editor-model";
import type { EditorSaveState } from "@/page-builder/editor/editor-types";
import type { LayoutSlugInfo } from "@/page-builder/layout-slugs";
import {
  createSitePage,
  fetchSitePage,
} from "@/page-builder/services/site-pages";
import type { SitePageRecord } from "@/page-builder/types";

type UsePageEditorSessionOptions = {
  slug: string;
  layoutInfo: LayoutSlugInfo | null;
  hydrate: (page: SitePageRecord) => void;
  setPage: Dispatch<SetStateAction<SitePageRecord | null>>;
  clearTimer: () => void;
  updateSaveState: (next: EditorSaveState) => void;
};

export function usePageEditorSession({
  slug,
  layoutInfo,
  hydrate,
  setPage,
  clearTimer,
  updateSaveState,
}: UsePageEditorSessionOptions) {
  const [loadError, setLoadError] = useState<string | null>(null);
  const [missingLayout, setMissingLayout] = useState<LayoutSlugInfo | null>(null);
  const [creatingLayout, setCreatingLayout] = useState(false);

  useEffect(() => {
    let active = true;
    clearTimer();

    fetchSitePage(slug)
      .then((nextPage) => {
        if (!active) {
          return;
        }
        setMissingLayout(null);
        setLoadError(null);
        hydrate(nextPage);
      })
      .catch((error: unknown) => {
        if (!active) {
          return;
        }
        const status = (error as { response?: { status?: number } })?.response?.status;
        if (status === 404 && layoutInfo) {
          setMissingLayout(layoutInfo);
          setPage(null);
          updateSaveState("loading");
          return;
        }
        setLoadError("Không tải được trang. Kiểm tra quyền truy cập hoặc thử lại.");
        updateSaveState("error");
      });

    return () => {
      active = false;
      clearTimer();
    };
  }, [clearTimer, hydrate, layoutInfo, setPage, slug, updateSaveState]);

  const handleReload = useCallback(async () => {
    clearTimer();
    updateSaveState("loading");
    try {
      const nextPage = await fetchSitePage(slug);
      setMissingLayout(null);
      setLoadError(null);
      hydrate(nextPage);
    } catch (error) {
      const status = (error as { response?: { status?: number } })?.response?.status;
      if (status === 404 && layoutInfo) {
        setMissingLayout(layoutInfo);
        return;
      }
      setLoadError("Không tải lại được trang.");
      updateSaveState("error");
    }
  }, [clearTimer, hydrate, layoutInfo, slug, updateSaveState]);

  const handleCreateLayout = useCallback(async () => {
    if (!layoutInfo || creatingLayout) {
      return;
    }
    setCreatingLayout(true);
    try {
      await createSitePage({
        slug,
        title: layoutTitle(layoutInfo),
        page_type: layoutInfo.pageType,
      });
      const nextPage = await fetchSitePage(slug);
      setMissingLayout(null);
      setLoadError(null);
      hydrate(nextPage);
      toast.success("Đã tạo bố cục.");
    } catch (error) {
      console.error("[page-editor] cannot create layout", error);
      toast.error("Không tạo được bố cục. Thử lại sau.");
    } finally {
      setCreatingLayout(false);
    }
  }, [creatingLayout, hydrate, layoutInfo, slug]);

  return {
    loadError,
    missingLayout,
    creatingLayout,
    handleReload,
    handleCreateLayout,
  };
}
