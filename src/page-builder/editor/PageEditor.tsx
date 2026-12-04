"use client";

import "@puckeditor/core/puck.css";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Puck, type Config, type Data } from "@puckeditor/core";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Loader2,
  RefreshCw,
  Rocket,
  Save,
} from "lucide-react";
import { toast } from "sonner";
import { puckConfig } from "@/page-builder/config/puck.config";
import { EditorUnpublishedChanges } from "@/page-builder/editor/UnpublishedChanges";
import { getStorefrontThemeStyle, parseStorefrontTheme, type StorefrontTheme } from "@/page-builder/theme";
import {
  formatSitePageIssueLocation,
  validateSitePageDraftData,
  type SitePageIssue,
} from "@/page-builder/site-page-schema";
import type { SitePageChange, SitePageData, SitePageRecord } from "@/page-builder/types";
import {
  fetchSitePage,
  isConflictError,
  publishSitePage,
  saveSitePageDraft,
  type SitePageSummary,
} from "@/page-builder/services/site-pages";

type SaveState = "loading" | "saved" | "dirty" | "saving" | "error" | "conflict" | "invalid";

const SAVE_DEBOUNCE_MS = 1000;

const stateLabel: Record<SaveState, string> = {
  loading: "Đang tải",
  saved: "Đã lưu",
  dirty: "Có thay đổi",
  saving: "Đang lưu...",
  error: "Lưu thất bại",
  conflict: "Xung đột phiên bản",
  invalid: "Cần sửa dữ liệu",
};

const MAX_VISIBLE_ISSUES = 5;
const formatIssue = (issue: SitePageIssue) =>
  `${formatSitePageIssueLocation(issue.path)}: ${issue.message}`;
export default function PageEditor({ slug }: { slug: string }) {
  const router = useRouter();
  const [page, setPage] = useState<SitePageRecord | null>(null);
  const [changes, setChanges] = useState<SitePageChange[]>([]);
  const [previewTheme, setPreviewTheme] = useState<StorefrontTheme | null>(null);
  const [saveState, setSaveState] = useState<SaveState>("loading");
  const [publishing, setPublishing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [validationIssues, setValidationIssues] = useState<SitePageIssue[]>([]);

  const dataRef = useRef<SitePageData | null>(null);
  const versionRef = useRef(0);
  const saveStateRef = useRef<SaveState>("loading");
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const savingRef = useRef(false);
  const pendingRef = useRef<SitePageData | null>(null);
  const flushRef = useRef<() => Promise<void>>(async () => {});

  const updateSaveState = useCallback((next: SaveState) => {
    saveStateRef.current = next;
    setSaveState(next);
  }, []);

  const applyValidation = useCallback((issues: SitePageIssue[]) => {
    setValidationIssues(issues);
  }, []);

  /** Validate a snapshot without notifying the merchant (used while loading). */
  const collectIssues = useCallback(
    (data: SitePageData): SitePageIssue[] => validateSitePageDraftData(data).issues,
    [],
  );

  /**
   * Validate before a write. Shows a concise Vietnamese message near the save
   * controls and keeps the invalid draft in the editor so the merchant can fix
   * the block instead of losing it to a failed request.
   */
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
      const more = issues.length > MAX_VISIBLE_ISSUES ? ` (+${issues.length - MAX_VISIBLE_ISSUES} lỗi khác)` : "";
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
      setPage(nextPage);
      setChanges(nextPage.unpublished_changes ?? []);
      setPreviewTheme(
        parseStorefrontTheme(
          (nextPage.draft_data.root as unknown as { props?: { theme?: unknown } })?.props?.theme,
        ),
      );
      dataRef.current = nextPage.draft_data;
      versionRef.current = nextPage.draft_version;
      pendingRef.current = null;

      // An old draft can already be invalid (legacy data). Surface it instead
      // of silently saving later, but do not block opening the editor.
      const issues = collectIssues(nextPage.draft_data);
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

    // Never send malformed local data; the draft stays in the editor to fix.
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

      const currentState = saveStateRef.current as SaveState;

      if (savedSuccessfully && dataRef.current && dataRef.current !== snapshot) {
        pendingRef.current = dataRef.current;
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
  useEffect(() => {
    let active = true;
    clearTimer();

    fetchSitePage(slug)
      .then((nextPage) => {
        if (active) hydrate(nextPage);
      })
      .catch(() => {
        if (active) {
          setLoadError("Không tải được trang. Kiểm tra quyền truy cập hoặc thử lại.");
          updateSaveState("error");
        }
      });

    return () => {
      active = false;
      clearTimer();
    };
  }, [clearTimer, hydrate, slug, updateSaveState]);

  const handleChange = useCallback(
    (nextData: SitePageData) => {
      if (JSON.stringify(nextData) === JSON.stringify(dataRef.current)) {
        return;
      }

      dataRef.current = nextData;
      setPreviewTheme(
        parseStorefrontTheme((nextData.root as unknown as { props?: { theme?: unknown } })?.props?.theme),
      );
      if (saveStateRef.current === "conflict") {
        return;
      }

      // Validate live so the merchant sees which block needs fixing, but never
      // rewrite the data Puck is editing. An invalid draft stays local.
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

  const handleManualSave = useCallback(() => {
    clearTimer();
    void flushRef.current();
  }, [clearTimer]);

  const handlePublish = useCallback(async () => {
    if (publishing || savingRef.current || saveStateRef.current !== "saved") {
      return;
    }

    // Re-check the local draft even when it was loaded as "saved": legacy data
    // may be structurally invalid and must not reach the publish endpoint.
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
  }, [applyValidation, gateBeforeWrite, publishing, router, slug, updateSaveState]);

  const handleReload = useCallback(async () => {
    clearTimer();
    updateSaveState("loading");
    try {
      hydrate(await fetchSitePage(slug));
    } catch {
      setLoadError("Không tải lại được trang.");
      updateSaveState("error");
    }
  }, [clearTimer, hydrate, slug, updateSaveState]);
  if (loadError) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-700">
        <p>{loadError}</p>
        <button
          type="button"
          onClick={handleReload}
          className="mt-3 inline-flex items-center gap-2 rounded-lg border border-red-300 px-3 py-2 font-medium hover:bg-red-100"
        >
          <RefreshCw className="h-4 w-4" />
          Thử lại
        </button>
      </div>
    );
  }

  if (!page) {
    return (
      <div className="flex items-center justify-center py-24 text-slate-500">
        <Loader2 className="mr-2 h-5 w-5 animate-spin" />
        Đang tải trang...
      </div>
    );
  }

  const canPublish = saveState === "saved" && !publishing;
  const themeStyle = getStorefrontThemeStyle(previewTheme);
  const editorOverrides = {
    headerActions: ({ children }: { children: ReactNode }) => (
      <>
        {children}
        <EditorUnpublishedChanges changes={changes} />
      </>
    ),
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            href="/admin/online-store/pages"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <ArrowLeft className="h-4 w-4" />
            Danh sách trang
          </Link>
          <div>
            <h1 className="text-xl font-semibold text-slate-900">{page.title}</h1>
            <p className="text-xs text-slate-500">
              {page.slug} · {page.published_version ? "Đã xuất bản" : "Chưa xuất bản"}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span
            role="status"
            aria-live="polite"
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${
              saveState === "error" || saveState === "conflict" || saveState === "invalid"
                ? "bg-red-50 text-red-700"
                : saveState === "saved"
                  ? "bg-emerald-50 text-emerald-700"
                  : "bg-amber-50 text-amber-700"
            }`}
          >
            {saveState === "saving" ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : saveState === "saved" ? (
              <CheckCircle2 className="h-3.5 w-3.5" />
            ) : (
              <AlertCircle className="h-3.5 w-3.5" />
            )}
            {stateLabel[saveState]}
          </span>

          <button
            type="button"
            onClick={handleManualSave}
            disabled={saveState === "saving" || saveState === "conflict"}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            Lưu nháp
          </button>

          <button
            type="button"
            onClick={handlePublish}
            disabled={!canPublish}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {publishing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Rocket className="h-4 w-4" />}
            Xuất bản
          </button>
        </div>
      </div>
      {saveState === "conflict" ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          <span>Trang đã bị thay đổi ở tab/thiết bị khác. Tải lại để lấy bản mới nhất trước khi tiếp tục.</span>
          <button
            type="button"
            onClick={handleReload}
            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-white px-3 py-1.5 font-medium hover:bg-amber-100"
          >
            <RefreshCw className="h-4 w-4" />
            Tải lại
          </button>
        </div>
      ) : null}

      {saveState === "invalid" && validationIssues.length > 0 ? (
        <div
          role="alert"
          aria-live="polite"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          <p className="font-semibold">
            Bản nháp chưa hợp lệ, cần sửa trước khi lưu hoặc xuất bản.
          </p>
          <ul className="mt-1.5 list-disc space-y-0.5 pl-5 text-xs">
            {validationIssues.slice(0, MAX_VISIBLE_ISSUES).map((issue, index) => (
              <li key={`${issue.path.join(".")}-${index}`}>{formatIssue(issue)}</li>
            ))}
          </ul>
          {validationIssues.length > MAX_VISIBLE_ISSUES ? (
            <p className="mt-1.5 text-xs">
              Còn {validationIssues.length - MAX_VISIBLE_ISSUES} lỗi khác.
            </p>
          ) : null}
        </div>
      ) : null}

      <p className="text-xs text-slate-500">
        {page.published_version
          ? "Chỉ nội dung đã xuất bản mới hiển thị trên storefront. Dấu ! đánh dấu thay đổi chưa xuất bản."
          : "Trang chưa từng xuất bản. Nội dung bên dưới sẽ được đưa lên storefront ở lần xuất bản đầu tiên."}
      </p>
      <div
        className="h-[calc(100vh-15rem)] min-h-[640px] overflow-hidden rounded-xl border border-slate-200 bg-white"
        style={themeStyle}
      >
        <Puck
          config={puckConfig as unknown as Config}
          data={page.draft_data as unknown as Data}
          onChange={(next) => handleChange(next as unknown as SitePageData)}
          iframe={{ enabled: false }}
          height="100%"
          headerTitle={page.title}
          metadata={{ pageSlug: slug }}
          overrides={editorOverrides}
        />
      </div>
    </div>
  );
}