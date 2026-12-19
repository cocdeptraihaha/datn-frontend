"use client";

import { useCallback, useState, type MutableRefObject } from "react";
import { toast } from "sonner";
import type { EditorSaveState } from "@/page-builder/editor/editor-types";
import {
  fetchSitePage,
  fetchSitePageVersions,
  isConflictError,
  restoreSitePageVersion,
} from "@/page-builder/services/site-pages";
import type { SitePageIssue } from "@/page-builder/site-page-schema";
import type { SitePageData, SitePageRecord, SitePageVersion } from "@/page-builder/types";

type UsePageEditorHistoryOptions = {
  slug: string;
  versionRef: MutableRefObject<number>;
  savingRef: MutableRefObject<boolean>;
  saveStateRef: MutableRefObject<EditorSaveState>;
  clearTimer: () => void;
  collectIssues: (data: SitePageData) => SitePageIssue[];
  applyValidation: (issues: SitePageIssue[]) => void;
  hydrate: (page: SitePageRecord) => void;
  updateSaveState: (next: EditorSaveState) => void;
};

export function usePageEditorHistory({
  slug,
  versionRef,
  savingRef,
  saveStateRef,
  clearTimer,
  collectIssues,
  applyValidation,
  hydrate,
  updateSaveState,
}: UsePageEditorHistoryOptions) {
  const [historyOpen, setHistoryOpen] = useState(false);
  const [versions, setVersions] = useState<SitePageVersion[]>([]);
  const [versionsLoading, setVersionsLoading] = useState(false);
  const [versionsError, setVersionsError] = useState<string | null>(null);
  const [restoringVersion, setRestoringVersion] = useState<number | null>(null);

  const refreshVersions = useCallback(async () => {
    setVersionsLoading(true);
    setVersionsError(null);
    try {
      const list = await fetchSitePageVersions(slug);
      setVersions(Array.isArray(list) ? list : []);
    } catch (error) {
      console.error("[page-editor] cannot load versions", error);
      setVersionsError("Không tải được lịch sử xuất bản.");
    } finally {
      setVersionsLoading(false);
    }
  }, [slug]);

  const refreshVersionsSilently = useCallback(() => {
    void fetchSitePageVersions(slug)
      .then((list) => setVersions(list))
      .catch((error) => console.error("[page-editor] cannot refresh versions", error));
  }, [slug]);

  const handleToggleHistory = useCallback(() => {
    if (historyOpen) {
      setHistoryOpen(false);
      return;
    }
    setHistoryOpen(true);
    void refreshVersions();
  }, [historyOpen, refreshVersions]);

  const closeHistory = useCallback(() => setHistoryOpen(false), []);

  const handleRestoreVersion = useCallback(
    async (version: number) => {
      if (restoringVersion !== null || savingRef.current || saveStateRef.current === "conflict") {
        return;
      }
      clearTimer();
      setRestoringVersion(version);
      try {
        const restored = await restoreSitePageVersion(slug, version, versionRef.current);
        const nextPage =
          restored && restored.draft_data ? restored : await fetchSitePage(slug);
        hydrate(nextPage);
        applyValidation(collectIssues(nextPage.draft_data));
        toast.success(`Đã khôi phục bản #${version} vào bản nháp. Xuất bản để áp dụng.`);
        void refreshVersions();
      } catch (error) {
        if (isConflictError(error)) {
          updateSaveState("conflict");
          toast.error("Bản nháp đã thay đổi ở phiên khác. Hãy tải lại trước khi khôi phục.");
        } else {
          console.error("[page-editor] cannot restore version", error);
          toast.error("Không khôi phục được bản xuất bản. Thử lại sau.");
        }
      } finally {
        setRestoringVersion(null);
      }
    },
    [
      applyValidation,
      clearTimer,
      collectIssues,
      hydrate,
      refreshVersions,
      restoringVersion,
      saveStateRef,
      savingRef,
      slug,
      updateSaveState,
      versionRef,
    ],
  );

  return {
    historyOpen,
    versions,
    versionsLoading,
    versionsError,
    restoringVersion,
    refreshVersions,
    refreshVersionsSilently,
    handleToggleHistory,
    handleRestoreVersion,
    closeHistory,
  };
}
