"use client";

import "@puckeditor/core/puck.css";
import "./puck-theme.css";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Puck, type Config, type Data, type PuckAction } from "@puckeditor/core";
import { Loader2, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import api from "@/lib/api";
import { unwrapList } from "@/lib/apiEnvelope";
import { puckConfig } from "@/page-builder/config/puck.config";
import {
  EditorHeaderBridge,
  EditorPuckBridgeProvider,
  EditorToolbar,
  EMPTY_PUCK_SNAPSHOT,
  revealRootThemeFields,
  samePuckSnapshot,
  type EditorPuckSnapshot,
  type EditorPreviewDevice,
  type EditorSaveState,
  type PreviewCategoryOption,
  type PreviewProductOption,
} from "@/page-builder/editor/EditorToolbar";
import { useShopPreviewTheme } from "@/page-builder/editor/EditorPalette";
import type { BlockSelector } from "@/page-builder/editor/UnpublishedChanges";
import TemplatePicker, { type TemplatePickerTarget } from "@/page-builder/editor/TemplatePicker";
import ThemeKitPicker, { type ThemeKitApplyMode } from "@/page-builder/editor/ThemeKitPicker";
import VersionHistory from "@/page-builder/editor/VersionHistory";
import {
  EDITOR_IFRAME_CONFIG,
  EDITOR_INITIAL_UI,
  EDITOR_VIEWPORTS,
  EditorPreviewIframe,
  PreviewThemeProvider,
} from "@/page-builder/editor/editor-preview-frame";
import { ProductLayoutProvider } from "@/page-builder/product/product-context";
import { CollectionLayoutProvider } from "@/page-builder/product/collection-context";
import { getStorefrontThemeStyle, parseStorefrontTheme, type StorefrontTheme } from "@/page-builder/theme";
import {
  applyThemeKitLayout,
  applyThemeKitPalette,
  type StoreThemeKit,
} from "@/page-builder/theme-kits";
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

const SAVE_DEBOUNCE_MS = 1000;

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

const VIEWPORT_WIDTH: Record<EditorPreviewDevice, 390 | 768 | 1280> = {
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

export default function PageEditor({
  slug,
  storeName,
}: {
  slug: string;
  storeName?: string;
}) {
  const router = useRouter();
  const layoutInfo = useMemo(() => parseLayoutSlug(slug), [slug]);
  const shopPreviewTheme = useShopPreviewTheme(slug);
  const [page, setPage] = useState<SitePageRecord | null>(null);
  const [changes, setChanges] = useState<SitePageChange[]>([]);
  const [previewTheme, setPreviewTheme] = useState<StorefrontTheme | null>(null);
  const [saveState, setSaveState] = useState<EditorSaveState>("loading");
  const [publishing, setPublishing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [missingLayout, setMissingLayout] = useState<LayoutSlugInfo | null>(null);
  const [creatingLayout, setCreatingLayout] = useState(false);
  const [validationIssues, setValidationIssues] = useState<SitePageIssue[]>([]);
  const [device, setDevice] = useState<EditorPreviewDevice>("desktop");
  const [puckSnapshot, setPuckSnapshot] = useState<EditorPuckSnapshot>(EMPTY_PUCK_SNAPSHOT);
  const [templateOpen, setTemplateOpen] = useState(false);
  const [themePickerOpen, setThemePickerOpen] = useState(false);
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
  const saveStateRef = useRef<EditorSaveState>("loading");
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const savingRef = useRef(false);
  const pendingRef = useRef<SitePageData | null>(null);
  const flushRef = useRef<() => Promise<void>>(async () => {});
  const dispatchRef = useRef<((action: PuckAction) => void) | null>(null);
  const deviceRef = useRef<EditorPreviewDevice>("desktop");
  const themePanelTriggeredRef = useRef(false);

  const updateSaveState = useCallback((next: EditorSaveState) => {
    saveStateRef.current = next;
    setSaveState(next);
  }, []);

  const handlePuckSnapshot = useCallback((next: EditorPuckSnapshot) => {
    setPuckSnapshot((current) => (samePuckSnapshot(current, next) ? current : next));
  }, []);

  useEffect(() => {
    if (slug !== "home") {
      themePanelTriggeredRef.current = false;
      return;
    }
    if (themePanelTriggeredRef.current || !puckSnapshot.dispatch) {
      return;
    }
    const search = typeof window !== "undefined" ? window.location.search : "";
    if (new URLSearchParams(search).get("panel") !== "theme") {
      return;
    }
    themePanelTriggeredRef.current = true;
    revealRootThemeFields(puckSnapshot.dispatch);
  }, [puckSnapshot.dispatch, slug]);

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

  const handleApplyThemeKit = useCallback(
    (kit: StoreThemeKit, mode: ThemeKitApplyMode) => {
      const base = dataRef.current ?? page?.draft_data;
      if (!base) {
        return;
      }

      const next =
        mode === "palette"
          ? applyThemeKitPalette(base, kit)
          : applyThemeKitLayout(base, kit, {
              storeName,
              title: page?.title || dataRef.current?.root?.props?.title,
            });

      applyTemplateData(next);
      setThemePickerOpen(false);
      toast.success(
        mode === "palette"
          ? `Đã đổi bảng màu sang “${kit.name}”. Xuất bản để cập nhật storefront.`
          : `Đã áp dụng bố cục “${kit.name}” vào bản nháp. Xuất bản để cập nhật storefront.`,
      );
    },
    [applyTemplateData, page?.draft_data, page?.title, storeName],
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

  const handleDeviceChange = useCallback((next: EditorPreviewDevice) => {
    deviceRef.current = next;
    setDevice(next);
    dispatchRef.current?.(makeViewportAction(VIEWPORT_WIDTH[next]));
  }, []);

  const puckDispatch = puckSnapshot.dispatch;

  const handleSetItemSelector = useCallback(
    (selector: BlockSelector) => {
      puckDispatch?.({
        type: "setUi",
        ui: { itemSelector: selector },
      });
    },
    [puckDispatch],
  );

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
      header: EditorHeaderBridge,
      iframe: EditorPreviewIframe,
    }),
    [],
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

  const effectivePreviewTheme =
    previewTheme ?? (slug === "home" ? null : shopPreviewTheme);
  const themeStyle = getStorefrontThemeStyle(effectivePreviewTheme);
  const templateTarget: TemplatePickerTarget =
    layoutInfo?.pageType === "product"
      ? "product"
      : layoutInfo?.pageType === "collection"
        ? "collection"
        : "home";
  const previewIdentifier = previewProductId || undefined;
  const previewCategoryNumber = previewCategoryId ? Number(previewCategoryId) : null;

  const publishDisabledReason = publishing
    ? "Đang xuất bản trang."
    : saveState === "saving"
      ? "Đang lưu bản nháp. Vui lòng đợi."
      : saveState === "dirty"
        ? "Có thay đổi chưa lưu. Đợi tự lưu hoặc bấm Lưu nháp."
        : saveState === "invalid"
          ? "Bản nháp chưa hợp lệ. Sửa lỗi trước khi xuất bản."
          : saveState === "conflict"
            ? "Có xung đột phiên bản. Tải lại trước khi xuất bản."
            : saveState === "error"
              ? "Lưu nháp thất bại. Hãy lưu lại trước khi xuất bản."
              : saveState === "loading"
                ? "Đang tải trang."
                : null;
  const saveDisabledReason =
    saveState === "saving"
      ? "Đang lưu bản nháp. Vui lòng đợi."
      : saveState === "conflict"
        ? "Có xung đột phiên bản. Tải lại trước khi lưu."
        : null;
  const infoNote = page.published_version
    ? "Chỉ nội dung đã xuất bản mới hiển thị trên storefront. Dấu ! đánh dấu thay đổi chưa xuất bản."
    : "Trang chưa từng xuất bản. Nội dung bên dưới sẽ được đưa lên storefront ở lần xuất bản đầu tiên.";

  let notice: ReactNode = null;
  if (saveState === "conflict" || (saveState === "invalid" && validationIssues.length > 0)) {
    notice = (
      <>
        {saveState === "conflict" ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] px-4 py-3 text-sm text-[var(--app-warning)] shadow-lg">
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
            className="rounded-xl border border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] px-4 py-3 text-sm text-[var(--app-danger)] shadow-lg"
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
      </>
    );
  }

  return (
    <div
      data-testid="puck-preview-frame"
      data-preview-device={device}
      className="puck-editor-surface fixed inset-0 z-40 flex h-dvh w-full flex-col overflow-hidden bg-[var(--app-card)] text-[var(--app-card-foreground)]"
    >
      <EditorToolbar
        page={page}
        saveState={saveState}
        publishing={publishing}
        changes={changes}
        device={device}
        snapshot={puckSnapshot}
        layoutInfo={layoutInfo}
        previewProducts={previewProducts}
        previewCategories={previewCategories}
        previewProductId={previewProductId}
        previewCategoryId={previewCategoryId}
        previewCollectionSlug={previewCollectionSlug}
        templateOpen={templateOpen}
        themePickerOpen={themePickerOpen}
        historyOpen={historyOpen}
        saveDisabledReason={saveDisabledReason}
        publishDisabledReason={publishDisabledReason}
        infoNote={infoNote}
        notice={notice}
        onDeviceChange={handleDeviceChange}
        onManualSave={handleManualSave}
        onPublish={() => void handlePublish()}
        onToggleTemplate={() => setTemplateOpen((open) => !open)}
        onToggleThemePicker={() => setThemePickerOpen((open) => !open)}
        onToggleHistory={handleToggleHistory}
        onPreviewProductChange={setPreviewProductId}
        onPreviewCategoryChange={handlePreviewCategoryChange}
        onPreviewCollectionChange={setPreviewCollectionSlug}
        onSetItemSelector={handleSetItemSelector}
      />

      <div className="relative min-h-0 flex-1 overflow-hidden">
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
              <EditorPuckBridgeProvider
                onBridgeChange={handlePuckSnapshot}
                onViewportReady={handleViewportReady}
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
              </EditorPuckBridgeProvider>
            </CollectionLayoutProvider>
          </ProductLayoutProvider>
        </PreviewThemeProvider>
      </div>

      {templateOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Chọn mẫu bố cục"
          className="fixed inset-0 z-[80] overflow-y-auto bg-[var(--app-overlay)] p-3 sm:p-6"
        >
          <div className="mx-auto w-full max-w-4xl">
            <TemplatePicker
              target={templateTarget}
              currentData={page.draft_data}
              onApply={applyTemplateData}
              onClose={() => setTemplateOpen(false)}
            />
          </div>
        </div>
      ) : null}

      {themePickerOpen && slug === "home" ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Bộ giao diện cửa hàng"
          className="fixed inset-0 z-[80] overflow-y-auto bg-[var(--app-overlay)] p-3 sm:p-6"
        >
          <div className="mx-auto w-full max-w-4xl">
            <ThemeKitPicker
              currentTheme={previewTheme}
              storeName={storeName}
              onApply={handleApplyThemeKit}
              onClose={() => setThemePickerOpen(false)}
            />
          </div>
        </div>
      ) : null}

      {historyOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Lịch sử xuất bản"
          className="fixed inset-0 z-[80] overflow-y-auto bg-[var(--app-overlay)] p-3 sm:p-6"
        >
          <div className="mx-auto w-full max-w-2xl">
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
          </div>
        </div>
      ) : null}
    </div>
  );
}
