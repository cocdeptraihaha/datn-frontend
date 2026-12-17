"use client";

import "@puckeditor/core/puck.css";
import "./puck-theme.css";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Puck, type Config, type Data, type PuckAction } from "@puckeditor/core";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  History,
  LayoutTemplate,
  Loader2,
  Monitor,
  RefreshCw,
  Rocket,
  Save,
  Smartphone,
  Tablet,
} from "lucide-react";
import { toast } from "sonner";
import api from "@/lib/api";
import { unwrapList } from "@/lib/apiEnvelope";
import { puckConfig } from "@/page-builder/config/puck.config";
import { EditorUnpublishedChanges } from "@/page-builder/editor/UnpublishedChanges";
import TemplatePicker, { type TemplatePickerTarget } from "@/page-builder/editor/TemplatePicker";
import VersionHistory from "@/page-builder/editor/VersionHistory";
import {
  EDITOR_IFRAME_CONFIG,
  EDITOR_INITIAL_UI,
  EDITOR_VIEWPORTS,
  EditorPreviewIframe,
  PreviewThemeProvider,
  ViewportDispatchBridge,
} from "@/page-builder/editor/editor-preview-frame";
import { ProductLayoutProvider } from "@/page-builder/product/product-context";
import { CollectionLayoutProvider } from "@/page-builder/product/collection-context";
import { getStorefrontThemeStyle, parseStorefrontTheme, type StorefrontTheme } from "@/page-builder/theme";
import {
  formatSitePageIssueLocation,
  validateSitePageDraftData,
  type SitePageIssue,
} from "@/page-builder/site-page-schema";
import type {
  SitePageChange,
  SitePageData,
  SitePageRecord,
  SitePageVersion,
} from "@/page-builder/types";
import { parseLayoutSlug, type LayoutSlugInfo } from "@/page-builder/layout-slugs";
import {
  createSitePage,
  fetchSitePage,
  fetchSitePageVersions,
  isConflictError,
  publishSitePage,
  restoreSitePageVersion,
  saveSitePageDraft,
  type SitePageSummary,
} from "@/page-builder/services/site-pages";

type SaveState = "loading" | "saved" | "dirty" | "saving" | "error" | "conflict" | "invalid";

type PreviewDevice = "desktop" | "tablet" | "mobile";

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

const normalizeDraftTitle = (data: SitePageData, pageTitle: string): SitePageData => {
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

const VIEWPORT_WIDTH: Record<PreviewDevice, 390 | 768 | 1280> = {
  mobile: 390,
  tablet: 768,
  desktop: 1280,
};

const makeViewportAction = (width: 390 | 768 | 1280): PuckAction => ({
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

const deviceOptions: Array<{ value: PreviewDevice; label: string; icon: typeof Monitor }> = [
  { value: "desktop", label: "Máy tính", icon: Monitor },
  { value: "tablet", label: "Máy tính bảng", icon: Tablet },
  { value: "mobile", label: "Điện thoại", icon: Smartphone },
];

const layoutTitle = (info: LayoutSlugInfo): string => {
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

type PreviewProductOption = { id: number; name: string; categoryId?: number | null };
type PreviewCategoryOption = { id: number; name: string; slug: string };

export default function PageEditor({ slug }: { slug: string }) {
  const router = useRouter();
  const layoutInfo = useMemo(() => parseLayoutSlug(slug), [slug]);
  const [page, setPage] = useState<SitePageRecord | null>(null);
  const [changes, setChanges] = useState<SitePageChange[]>([]);
  const [previewTheme, setPreviewTheme] = useState<StorefrontTheme | null>(null);
  const [saveState, setSaveState] = useState<SaveState>("loading");
  const [publishing, setPublishing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [missingLayout, setMissingLayout] = useState<LayoutSlugInfo | null>(null);
  const [creatingLayout, setCreatingLayout] = useState(false);
  const [validationIssues, setValidationIssues] = useState<SitePageIssue[]>([]);
  const [device, setDevice] = useState<PreviewDevice>("desktop");
  const [templateOpen, setTemplateOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [versions, setVersions] = useState<SitePageVersion[]>([]);
  const [versionsLoading, setVersionsLoading] = useState(false);
  const [versionsError, setVersionsError] = useState<string | null>(null);
  const [restoringVersion, setRestoringVersion] = useState<number | null>(null);
  const [editorRevision, setEditorRevision] = useState(0);
  const [previewProducts, setPreviewProducts] = useState<PreviewProductOption[]>([]);
  const [previewCategories, setPreviewCategories] = useState<PreviewCategoryOption[]>([]);
  const [previewProductId, setPreviewProductId] = useState(
    layoutInfo?.productId ? String(layoutInfo.productId) : "",
  );
  const [previewCategoryId, setPreviewCategoryId] = useState(
    layoutInfo?.categoryId ? String(layoutInfo.categoryId) : "",
  );
  const [previewCollectionSlug, setPreviewCollectionSlug] = useState("all");

  const dataRef = useRef<SitePageData | null>(null);
  const versionRef = useRef(0);
  const saveStateRef = useRef<SaveState>("loading");
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const savingRef = useRef(false);
  const pendingRef = useRef<SitePageData | null>(null);
  const flushRef = useRef<() => Promise<void>>(async () => {});
  const dispatchRef = useRef<((action: PuckAction) => void) | null>(null);
  const deviceRef = useRef<PreviewDevice>("desktop");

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
      const normalizedData = normalizeDraftTitle(nextPage.draft_data, nextPage.title);
      const normalizedPage =
        normalizedData === nextPage.draft_data
          ? nextPage
          : { ...nextPage, draft_data: normalizedData };

      setPage(normalizedPage);
      setEditorRevision((value) => value + 1);
      setChanges(nextPage.unpublished_changes ?? []);
      setPreviewTheme(
        parseStorefrontTheme(
          (normalizedData.root as unknown as { props?: { theme?: unknown } })?.props?.theme,
        ),
      );
      dataRef.current = normalizedData;
      versionRef.current = nextPage.draft_version;
      pendingRef.current = null;

      // An old draft can already be invalid (legacy data). Surface it instead
      // of silently saving later, but do not block opening the editor.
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
  }, [clearTimer, hydrate, layoutInfo, slug, updateSaveState]);

  useEffect(() => {
    if (!layoutInfo) {
      return;
    }

    let active = true;
    const params = { per_page: 100 };
    void Promise.all([
      api.get("/admin/products", { params: { ...params, is_active: 1 } }),
      api.get("/admin/categories", { params }),
    ])
      .then(([productRes, categoryRes]) => {
        if (!active) {
          return;
        }
        const products = unwrapList<{
          id: number;
          name: string;
          category_id?: number | null;
          category?: { id?: number } | null;
        }>(productRes.data).map((row) => ({
          id: row.id,
          name: row.name,
          categoryId: row.category_id ?? row.category?.id ?? null,
        }));
        const categories = unwrapList<{ id: number; name: string; slug: string }>(
          categoryRes.data,
        ).map((row) => ({ id: row.id, name: row.name, slug: row.slug }));

        setPreviewProducts(products);
        setPreviewCategories(categories);
        setPreviewProductId((current) => {
          if (current) {
            return current;
          }
          if (layoutInfo.productId) {
            return String(layoutInfo.productId);
          }
          if (layoutInfo.categoryId) {
            const matching = products.find((item) => item.categoryId === layoutInfo.categoryId);
            if (matching) {
              return String(matching.id);
            }
          }
          return products[0] ? String(products[0].id) : "";
        });
        setPreviewCategoryId((current) => {
          if (current) {
            return current;
          }
          return layoutInfo.categoryId ? String(layoutInfo.categoryId) : "";
        });
      })
      .catch((error) => {
        console.error("[page-editor] cannot load layout preview options", error);
      });

    return () => {
      active = false;
    };
  }, [layoutInfo]);

  const handlePreviewCategoryChange = useCallback(
    (value: string) => {
      setPreviewCategoryId(value);
      if (!value) {
        return;
      }
      const categoryId = Number(value);
      const matching = previewProducts.find((item) => item.categoryId === categoryId);
      if (matching) {
        setPreviewProductId(String(matching.id));
      }
    },
    [previewProducts],
  );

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

  const applyTemplateData = useCallback(
    (nextData: SitePageData) => {
      const currentTitle = page?.title || dataRef.current?.root?.props?.title;
      const next: SitePageData = {
        ...nextData,
        root: {
          ...nextData.root,
          props: {
            ...(nextData.root?.props ?? {}),
            ...(currentTitle === undefined ? {} : { title: currentTitle }),
          },
        },
      };
      dataRef.current = next;
      setPage((current) =>
        current
          ? {
              ...current,
              draft_data: next,
            }
          : current,
      );
      setPreviewTheme(
        parseStorefrontTheme((next.root as unknown as { props?: { theme?: unknown } })?.props?.theme),
      );
      setEditorRevision((value) => value + 1);

      const issues = collectIssues(next);
      applyValidation(issues);
      if (saveStateRef.current === "conflict") {
        return;
      }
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
    [applyValidation, clearTimer, collectIssues, page?.title, updateSaveState],
  );

  const handleManualSave = useCallback(() => {
    clearTimer();
    void flushRef.current();
  }, [clearTimer]);

  const handleViewportReady = useCallback((dispatch: ((action: PuckAction) => void) | null) => {
    dispatchRef.current = dispatch;
    if (dispatch) {
      dispatch(makeViewportAction(VIEWPORT_WIDTH[deviceRef.current]));
    }
  }, []);

  const handleDeviceChange = useCallback((next: PreviewDevice) => {
    deviceRef.current = next;
    setDevice(next);
    dispatchRef.current?.(makeViewportAction(VIEWPORT_WIDTH[next]));
  }, []);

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
      if (historyOpen) {
        void fetchSitePageVersions(slug)
          .then((list) => setVersions(list))
          .catch((error) => console.error("[page-editor] cannot refresh versions", error));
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
  }, [applyValidation, gateBeforeWrite, historyOpen, publishing, router, slug, updateSaveState]);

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

  const handleToggleHistory = useCallback(() => {
    setHistoryOpen((open) => {
      const next = !open;
      if (next) {
        void refreshVersions();
      }
      return next;
    });
  }, [refreshVersions]);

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
      slug,
      updateSaveState,
    ],
  );

  const editorOverrides = useMemo(
    () => ({
      headerActions: ({ children }: { children: ReactNode }) => (
        <>
          {children}
          <EditorUnpublishedChanges changes={changes} />
          <ViewportDispatchBridge onReady={handleViewportReady} />
        </>
      ),
      iframe: EditorPreviewIframe,
    }),
    [changes, handleViewportReady],
  );

  if (missingLayout) {
    return (
      <div className="rounded-xl border border-[var(--app-border)] bg-[var(--app-card)] p-8 text-center text-[var(--app-card-foreground)]">
        <h1 className="text-lg font-semibold text-[var(--app-card-foreground)]">{layoutTitle(missingLayout)}</h1>
        <p className="mt-2 text-sm text-[var(--app-muted-foreground)]">
          Bố cục chưa được tạo cho trang <span className="font-mono">{slug}</span>. Tạo bản nháp trống để bắt đầu
          thiết kế.
        </p>
        <button
          type="button"
          onClick={handleCreateLayout}
          disabled={creatingLayout}
          className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[var(--app-primary)] px-4 py-2 text-sm font-semibold text-[var(--app-primary-foreground)] hover:bg-[var(--app-primary-hover)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] disabled:opacity-50"
        >
          {creatingLayout ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          Tạo bố cục
        </button>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="rounded-xl border border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] p-6 text-sm text-[var(--app-danger)]">
        <p>{loadError}</p>
        <button
          type="button"
          onClick={handleReload}
          className="mt-3 inline-flex items-center gap-2 rounded-lg border border-[var(--app-danger-border)] bg-[var(--app-card)] px-3 py-2 font-medium text-[var(--app-danger)] hover:bg-[var(--app-danger-bg)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]"
        >
          <RefreshCw className="h-4 w-4" />
          Thử lại
        </button>
      </div>
    );
  }

  if (!page) {
    return (
      <div className="flex items-center justify-center py-24 text-[var(--app-muted-foreground)]">
        <Loader2 className="mr-2 h-5 w-5 animate-spin" />
        Đang tải trang...
      </div>
    );
  }

  const canPublish = saveState === "saved" && !publishing;
  const themeStyle = getStorefrontThemeStyle(previewTheme);
  const templateTarget: TemplatePickerTarget =
    layoutInfo?.pageType === "product"
      ? "product"
      : layoutInfo?.pageType === "collection"
        ? "collection"
        : "home";
  const previewIdentifier = previewProductId || undefined;
  const previewCategoryNumber = previewCategoryId ? Number(previewCategoryId) : null;

  return (
    <div className="space-y-4 text-[var(--app-card-foreground)]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            href="/admin/online-store/pages"
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-card)] px-3 py-2 text-sm font-medium text-[var(--app-card-foreground)] hover:bg-[var(--app-accent)] hover:text-[var(--app-accent-foreground)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]"
          >
            <ArrowLeft className="h-4 w-4" />
            Danh sách trang
          </Link>
          <div>
            <h1 className="text-xl font-semibold text-[var(--app-card-foreground)]">{page.title}</h1>
            <p className="text-xs text-[var(--app-muted-foreground)]">
              {page.slug} · {page.published_version ? "Đã xuất bản" : "Chưa xuất bản"}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span
            role="status"
            aria-live="polite"
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${
              saveState === "error" || saveState === "conflict" || saveState === "invalid"
                ? "border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] text-[var(--app-danger)]"
                : saveState === "saved"
                  ? "border-[var(--app-success-border)] bg-[var(--app-success-bg)] text-[var(--app-success)]"
                  : "border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] text-[var(--app-warning)]"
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
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--app-input)] bg-[var(--app-card)] px-3 py-2 text-sm font-medium text-[var(--app-card-foreground)] hover:bg-[var(--app-accent)] hover:text-[var(--app-accent-foreground)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            Lưu nháp
          </button>

          <button
            type="button"
            onClick={handlePublish}
            disabled={!canPublish}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--app-primary)] px-3 py-2 text-sm font-medium text-[var(--app-primary-foreground)] hover:bg-[var(--app-primary-hover)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {publishing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Rocket className="h-4 w-4" />}
            Xuất bản
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-card)] px-3 py-2">
        <div role="group" aria-label="Kích thước xem trước" className="flex items-center gap-1">
          {deviceOptions.map((option) => {
            const Icon = option.icon;
            return (
              <button
                key={option.value}
                type="button"
                aria-pressed={device === option.value}
                title={option.label}
                onClick={() => handleDeviceChange(option.value)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] ${
                  device === option.value
                    ? "bg-[var(--app-primary)] text-[var(--app-primary-foreground)] hover:bg-[var(--app-primary-hover)]"
                    : "border border-[var(--app-border)] bg-[var(--app-card)] text-[var(--app-muted-foreground)] hover:bg-[var(--app-accent)] hover:text-[var(--app-accent-foreground)]"
                }`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden />
                {option.label}
              </button>
            );
          })}
        </div>

        {layoutInfo ? (
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-1.5 text-xs text-[var(--app-muted-foreground)]">
              <span>Sản phẩm</span>
              <select
                aria-label="Xem trước sản phẩm"
                value={previewProductId}
                onChange={(event) => setPreviewProductId(event.target.value)}
                className="rounded-lg border border-[var(--app-input)] bg-[var(--app-card)] px-2 py-1.5 text-xs font-medium text-[var(--app-card-foreground)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]"
              >
                <option value="">Chọn sản phẩm</option>
                {previewProducts
                  .filter(
                    (productItem) =>
                      !previewCategoryId ||
                      productItem.categoryId === Number(previewCategoryId) ||
                      String(productItem.id) === previewProductId,
                  )
                  .map((productItem) => (
                    <option key={productItem.id} value={productItem.id}>
                      {productItem.name}
                    </option>
                  ))}
                {previewProductId &&
                !previewProducts.some((item) => String(item.id) === previewProductId) ? (
                  <option value={previewProductId}>Sản phẩm #{previewProductId}</option>
                ) : null}
              </select>
            </label>
            <label className="flex items-center gap-1.5 text-xs text-[var(--app-muted-foreground)]">
              <span>Danh mục</span>
              <select
                aria-label="Xem trước danh mục"
                value={previewCategoryId}
                onChange={(event) => handlePreviewCategoryChange(event.target.value)}
                className="rounded-lg border border-[var(--app-input)] bg-[var(--app-card)] px-2 py-1.5 text-xs font-medium text-[var(--app-card-foreground)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]"
              >
                <option value="">Tất cả</option>
                {previewCategories.map((categoryItem) => (
                  <option key={categoryItem.id} value={categoryItem.id}>
                    {categoryItem.name}
                  </option>
                ))}
                {previewCategoryId &&
                !previewCategories.some((item) => String(item.id) === previewCategoryId) ? (
                  <option value={previewCategoryId}>Danh mục #{previewCategoryId}</option>
                ) : null}
              </select>
            </label>
            {layoutInfo.kind === "collection" ? (
              <label className="flex items-center gap-1.5 text-xs text-[var(--app-muted-foreground)]">
                <span>Bộ sưu tập</span>
                <select
                  aria-label="Xem trước bộ sưu tập"
                  value={previewCollectionSlug}
                  onChange={(event) => setPreviewCollectionSlug(event.target.value)}
                  className="rounded-lg border border-[var(--app-input)] bg-[var(--app-card)] px-2 py-1.5 text-xs font-medium text-[var(--app-card-foreground)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]"
                >
                  <option value="all">Tất cả sản phẩm</option>
                  {previewCategories.map((categoryItem) => (
                    <option key={categoryItem.id} value={categoryItem.slug}>
                      {categoryItem.name}
                    </option>
                  ))}
                </select>
              </label>
            ) : null}
          </div>
        ) : null}

        <div className="ml-auto flex items-center gap-2">
          <button
            type="button"
            onClick={() => setTemplateOpen((open) => !open)}
            aria-expanded={templateOpen}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-card)] px-2.5 py-1.5 text-xs font-medium text-[var(--app-card-foreground)] hover:bg-[var(--app-accent)] hover:text-[var(--app-accent-foreground)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]"
          >
            <LayoutTemplate className="h-3.5 w-3.5" />
            Mẫu bố cục
          </button>
          <button
            type="button"
            onClick={handleToggleHistory}
            aria-expanded={historyOpen}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-card)] px-2.5 py-1.5 text-xs font-medium text-[var(--app-card-foreground)] hover:bg-[var(--app-accent)] hover:text-[var(--app-accent-foreground)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]"
          >
            <History className="h-3.5 w-3.5" />
            Lịch sử xuất bản
          </button>
        </div>
      </div>

      {templateOpen ? (
        <TemplatePicker
          target={templateTarget}
          currentData={page.draft_data}
          onApply={applyTemplateData}
          onClose={() => setTemplateOpen(false)}
        />
      ) : null}

      {historyOpen ? (
        <VersionHistory
          versions={versions}
          loading={versionsLoading}
          error={versionsError}
          publishedVersion={page.published_version}
          restoringVersion={restoringVersion}
          onRestore={handleRestoreVersion}
          onRefresh={() => void refreshVersions()}
          onClose={() => setHistoryOpen(false)}
        />
      ) : null}

      {saveState === "conflict" ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] px-4 py-3 text-sm text-[var(--app-warning)]">
          <span>Trang đã bị thay đổi ở tab/thiết bị khác. Tải lại để lấy bản mới nhất trước khi tiếp tục.</span>
          <button
            type="button"
            onClick={handleReload}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--app-warning-border)] bg-[var(--app-card)] px-3 py-1.5 font-medium text-[var(--app-warning)] hover:bg-[var(--app-warning-bg)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]"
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
          className="rounded-xl border border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] px-4 py-3 text-sm text-[var(--app-danger)]"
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

      <p className="text-xs text-[var(--app-muted-foreground)]">
        {page.published_version
          ? "Chỉ nội dung đã xuất bản mới hiển thị trên storefront. Dấu ! đánh dấu thay đổi chưa xuất bản."
          : "Trang chưa từng xuất bản. Nội dung bên dưới sẽ được đưa lên storefront ở lần xuất bản đầu tiên."}
      </p>

      <div className="flex h-[calc(100vh-19rem)] min-h-[640px] justify-center overflow-hidden rounded-xl border border-[var(--app-border)] bg-[var(--app-canvas)] p-2">
        <div
          data-testid="puck-preview-frame"
          data-preview-device={device}
          className="puck-editor-surface h-full w-full overflow-hidden rounded-xl border border-[var(--app-border)] bg-[var(--app-card)] text-[var(--app-card-foreground)] shadow-sm"
        >
          <PreviewThemeProvider style={themeStyle}>
            <ProductLayoutProvider
              identifier={previewIdentifier}
              categoryId={previewCategoryNumber}
              mode="editor"
            >
              <CollectionLayoutProvider
                collectionSlug={previewCollectionSlug}
                isAdminPreview
              >
                <Puck
                  key={editorRevision}
                  config={puckConfig as unknown as Config}
                  data={page.draft_data as unknown as Data}
                  onChange={(next) => handleChange(next as unknown as SitePageData)}
                  iframe={EDITOR_IFRAME_CONFIG}
                  viewports={EDITOR_VIEWPORTS}
                  ui={EDITOR_INITIAL_UI}
                  height="100%"
                  headerTitle={page.title}
                  metadata={{ pageSlug: slug, pageType: page.page_type }}
                  overrides={editorOverrides}
                />
              </CollectionLayoutProvider>
            </ProductLayoutProvider>
          </PreviewThemeProvider>
        </div>
      </div>
    </div>
  );
}
