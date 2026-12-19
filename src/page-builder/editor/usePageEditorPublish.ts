"use client";

import { useCallback, useState, type Dispatch, type MutableRefObject, type SetStateAction } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import type { EditorSaveState } from "@/page-builder/editor/editor-types";
import {
  isConflictError,
  publishSitePage,
  type SitePageSummary,
} from "@/page-builder/services/site-pages";
import type { SitePageIssue } from "@/page-builder/site-page-schema";
import type {
  SitePageChange,
  SitePageRecord,
} from "@/page-builder/types";

type UsePageEditorPublishOptions = {
  slug: string;
  gateBeforeWrite: (action: "save" | "publish") => boolean;
  applyValidation: (issues: SitePageIssue[]) => void;
  updateSaveState: (next: EditorSaveState) => void;
  saveStateRef: MutableRefObject<EditorSaveState>;
  savingRef: MutableRefObject<boolean>;
  versionRef: MutableRefObject<number>;
  setPage: Dispatch<SetStateAction<SitePageRecord | null>>;
  setChanges: Dispatch<SetStateAction<SitePageChange[]>>;
  historyOpen: boolean;
  refreshHistory: () => void;
};

export function usePageEditorPublish({
  slug,
  gateBeforeWrite,
  applyValidation,
  updateSaveState,
  saveStateRef,
  savingRef,
  versionRef,
  setPage,
  setChanges,
  historyOpen,
  refreshHistory,
}: UsePageEditorPublishOptions) {
  const router = useRouter();
  const [publishing, setPublishing] = useState(false);

  const handlePublish = useCallback(async () => {
    if (publishing || savingRef.current || saveStateRef.current !== "saved") {
      return;
    }

    if (!gateBeforeWrite("publish")) {
      return;
    }

    setPublishing(true);
    try {
      const published: SitePageSummary = await publishSitePage(slug, versionRef.current);
      setPage((current) =>
        current
          ? {
              ...current,
              ...published,
              has_unpublished_changes: false,
              unpublished_changes: [],
            }
          : current,
      );
      setChanges([]);
      applyValidation([]);
      updateSaveState("saved");
      if (historyOpen) {
        refreshHistory();
      }
      toast.success("Đã xuất bản trang.");
      router.refresh();
    } catch (error) {
      if (isConflictError(error)) {
        updateSaveState("conflict");
        toast.error("Bản nháp đã thay đổi. Hãy tải lại trước khi xuất bản.");
      } else {
        toast.error("Không xuất bản được trang. Thử lại sau.");
      }
    } finally {
      setPublishing(false);
    }
  }, [
    applyValidation,
    gateBeforeWrite,
    historyOpen,
    publishing,
    refreshHistory,
    router,
    saveStateRef,
    savingRef,
    setChanges,
    setPage,
    slug,
    updateSaveState,
    versionRef,
  ]);

  return { publishing, handlePublish };
}
