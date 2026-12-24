"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import {
  MAX_VISIBLE_ISSUES,
  SAVE_DEBOUNCE_MS,
  formatIssue,
  normalizeDraftTitle,
  readDraftTheme,
} from "@/page-builder/editor/page-editor-model";
import type { EditorSaveState } from "@/page-builder/editor/editor-types";
import {
  isConflictError,
  saveSitePageDraft,
} from "@/page-builder/services/site-pages";
import {
  validateSitePageDraftData,
  type SitePageIssue,
} from "@/page-builder/site-page-schema";
import type { StorefrontTheme } from "@/page-builder/theme";
import type { SitePageChange, SitePageData, SitePageRecord } from "@/page-builder/types";

export function usePageEditorDraft(slug: string) {
  const [page, setPage] = useState<SitePageRecord | null>(null);
  const [changes, setChanges] = useState<SitePageChange[]>([]);
  const [previewTheme, setPreviewTheme] = useState<StorefrontTheme | null>(null);
  const [saveState, setSaveState] = useState<EditorSaveState>("loading");
  const [validationIssues, setValidationIssues] = useState<SitePageIssue[]>([]);
  const [editorRevision, setEditorRevision] = useState(0);

  const dataRef = useRef<SitePageData | null>(null);
  const versionRef = useRef(0);
  const saveStateRef = useRef<EditorSaveState>("loading");
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const savingRef = useRef(false);
  const pendingRef = useRef<SitePageData | null>(null);
  const suppressPendingFlushRef = useRef(false);
  const flushRef = useRef<() => Promise<void>>(async () => {});

  const updateSaveState = useCallback((next: EditorSaveState) => {
    saveStateRef.current = next;
    setSaveState(next);
  }, []);

  const applyValidation = useCallback((issues: SitePageIssue[]) => {
    setValidationIssues(issues);
  }, []);

  const collectIssues = useCallback(
    (data: SitePageData): SitePageIssue[] => validateSitePageDraftData(data).issues,
    [],
  );

  const gateBeforeWrite = useCallback(
    (action: "save" | "publish"): boolean => {
      const data = dataRef.current;
      if (!data) {
        return false;
      }

      const issues = collectIssues(data);
      applyValidation(issues);

      if (issues.length === 0) {
        return true;
      }

      updateSaveState("invalid");
      const summary = issues
        .slice(0, MAX_VISIBLE_ISSUES)
        .map(formatIssue)
        .join("; ");
      const more =
        issues.length > MAX_VISIBLE_ISSUES ? ` (+${issues.length - MAX_VISIBLE_ISSUES} lỗi khác)` : "";
      toast.error(`Chưa thể ${action === "save" ? "lưu nháp" : "xuất bản"}: ${summary}${more}`);
      return false;
    },
    [applyValidation, collectIssues, updateSaveState],
  );

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const hydrate = useCallback(
    (nextPage: SitePageRecord) => {
      const normalizedData = normalizeDraftTitle(nextPage.draft_data, nextPage.title);
      const normalizedPage =
        normalizedData === nextPage.draft_data
          ? nextPage
          : { ...nextPage, draft_data: normalizedData };

      setPage(normalizedPage);
      setEditorRevision((value) => value + 1);
      setChanges(nextPage.unpublished_changes ?? []);
      setPreviewTheme(readDraftTheme(normalizedData));
      dataRef.current = normalizedData;
      versionRef.current = nextPage.draft_version;
      pendingRef.current = null;

      const issues = collectIssues(normalizedData);
      applyValidation(issues);
      updateSaveState(issues.length > 0 ? "invalid" : "saved");
    },
    [applyValidation, collectIssues, updateSaveState],
  );

  const flushDraft = useCallback(async () => {
    if (!dataRef.current || saveStateRef.current === "conflict") {
      return;
    }

    if (savingRef.current) {
      pendingRef.current = dataRef.current;
      return;
    }

    if (!gateBeforeWrite("save")) {
      return;
    }

    const snapshot = dataRef.current;
    const expectedVersion = versionRef.current;
    savingRef.current = true;
    let savedSuccessfully = false;
    updateSaveState("saving");

    try {
      const saved = await saveSitePageDraft(
        slug,
        snapshot,
        expectedVersion,
        snapshot.root?.props?.title,
      );

      savedSuccessfully = true;
      versionRef.current = saved.draft_version;
      setPage(saved);
      setChanges(saved.unpublished_changes ?? []);
      applyValidation([]);

      if (dataRef.current === snapshot) {
        pendingRef.current = null;
        updateSaveState("saved");
      } else {
        updateSaveState("dirty");
      }
    } catch (error) {
      if (isConflictError(error)) {
        clearTimer();
        updateSaveState("conflict");
        toast.error("Bản nháp đã thay đổi ở phiên khác. Hãy tải lại trước khi lưu.");
      } else {
        updateSaveState("error");
        toast.error("Không lưu được bản nháp. Kiểm tra kết nối rồi thử lại.");
      }
    } finally {
      savingRef.current = false;

      const currentState = saveStateRef.current as EditorSaveState;

      if (savedSuccessfully && dataRef.current && dataRef.current !== snapshot) {
        if (suppressPendingFlushRef.current) {
          suppressPendingFlushRef.current = false;
          pendingRef.current = null;
        } else {
          pendingRef.current = dataRef.current;
        }
      }

      if (savedSuccessfully && pendingRef.current && currentState !== "conflict") {
        const pending = pendingRef.current;
        pendingRef.current = null;
        dataRef.current = pending;
        void flushRef.current();
      }
    }
  }, [applyValidation, clearTimer, gateBeforeWrite, slug, updateSaveState]);

  useEffect(() => {
    flushRef.current = flushDraft;
  }, [flushDraft]);

  const handleChange = useCallback(
    (nextData: SitePageData) => {
      if (JSON.stringify(nextData) === JSON.stringify(dataRef.current)) {
        return;
      }

      dataRef.current = nextData;
      suppressPendingFlushRef.current = false;
      setPreviewTheme(readDraftTheme(nextData));
      if (saveStateRef.current === "conflict") {
        return;
      }

      const issues = collectIssues(nextData);
      applyValidation(issues);

      if (issues.length > 0) {
        clearTimer();
        updateSaveState("invalid");
        return;
      }

      updateSaveState("dirty");
      clearTimer();
      timerRef.current = setTimeout(() => {
        timerRef.current = null;
        void flushRef.current();
      }, SAVE_DEBOUNCE_MS);
    },
    [applyValidation, clearTimer, collectIssues, updateSaveState],
  );

  const applyDraftData = useCallback(
    (
      nextData: SitePageData,
      options: { autoSave: boolean; remount: boolean; preserveTitle: boolean },
    ) => {
      let next = nextData;
      if (options.preserveTitle) {
        const currentTitle = page?.title || dataRef.current?.root?.props?.title;
        next = {
          ...nextData,
          root: {
            ...nextData.root,
            props: {
              ...(nextData.root?.props ?? {}),
              ...(currentTitle === undefined ? {} : { title: currentTitle }),
            },
          },
        };
      }

      clearTimer();
      dataRef.current = next;
      if (!options.autoSave) {
        suppressPendingFlushRef.current = true;
        pendingRef.current = null;
      }
      if (options.remount) {
        setPage((current) =>
          current
            ? {
                ...current,
                draft_data: next,
              }
            : current,
        );
        setEditorRevision((value) => value + 1);
      }
      setPreviewTheme(readDraftTheme(next));

      const issues = collectIssues(next);
      applyValidation(issues);
      if (saveStateRef.current === "conflict") {
        return;
      }
      if (issues.length > 0) {
        updateSaveState("invalid");
        return;
      }
      updateSaveState("dirty");
      if (!options.autoSave) {
        return;
      }
      timerRef.current = setTimeout(() => {
        timerRef.current = null;
        void flushRef.current();
      }, SAVE_DEBOUNCE_MS);
    },
    [applyValidation, clearTimer, collectIssues, page?.title, updateSaveState],
  );

  const applyTemplateData = useCallback(
    (nextData: SitePageData) => {
      applyDraftData(nextData, { autoSave: true, remount: true, preserveTitle: true });
    },
    [applyDraftData],
  );

  const applyAiLayoutData = useCallback(
    (nextData: SitePageData, options?: { remount?: boolean }) => {
      applyDraftData(nextData, {
        autoSave: false,
        remount: options?.remount ?? false,
        preserveTitle: false,
      });
    },
    [applyDraftData],
  );

  const handleManualSave = useCallback(() => {
    clearTimer();
    void flushRef.current();
  }, [clearTimer]);

  const getCurrentData = useCallback(() => dataRef.current, []);

  return {
    page,
    setPage,
    getCurrentData,
    changes,
    setChanges,
    previewTheme,
    saveState,
    validationIssues,
    editorRevision,
    versionRef,
    saveStateRef,
    savingRef,
    hydrate,
    clearTimer,
    gateBeforeWrite,
    applyValidation,
    collectIssues,
    updateSaveState,
    handleChange,
    applyTemplateData,
    applyAiLayoutData,
    handleManualSave,
  };
}
