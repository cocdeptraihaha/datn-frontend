"use client";

import "@puckeditor/core/puck.css";
import "./puck-theme.css";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Puck, type Config, type Data } from "@puckeditor/core";
import { Loader2, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { getPuckConfigForPage } from "@/page-builder/config/puck.config";
import {
  EMPTY_PUCK_SNAPSHOT,
  samePuckSnapshot,
  type EditorPuckSnapshot,
} from "@/page-builder/editor/editor-types";
import {
  EditorHeaderBridge,
  EditorPuckBridgeProvider,
  EditorToolbar,
  revealRootThemeFields,
} from "@/page-builder/editor/EditorToolbar";
import { useShopPreviewTheme } from "@/page-builder/editor/EditorPalette";
import {
  getEditorInfoNote,
  getPublishDisabledReason,
  getSaveDisabledReason,
  layoutTitle,
} from "@/page-builder/editor/page-editor-model";
import type { BlockSelector } from "@/page-builder/editor/UnpublishedChanges";
import type { TemplatePickerTarget } from "@/page-builder/editor/TemplatePicker";
import type { ThemeKitApplyMode } from "@/page-builder/editor/ThemeKitPicker";
import TemplatePanel from "@/page-builder/editor/TemplatePanel";
import ThemeKitPanel from "@/page-builder/editor/ThemeKitPanel";
import HistoryPanel from "@/page-builder/editor/HistoryPanel";
import {
  AiLayoutPluginProvider,
  PAGE_EDITOR_PLUGINS,
  type AiLayoutPluginContextValue,
} from "@/page-builder/editor/AiLayoutPlugin";
import { resolveAiLayoutPage } from "@/page-builder/editor/ai-layout-model";
import EditorNotices from "@/page-builder/editor/EditorNotices";
import { usePageEditorDraft } from "@/page-builder/editor/usePageEditorDraft";
import { usePageEditorSession } from "@/page-builder/editor/usePageEditorSession";
import { usePageEditorPreview } from "@/page-builder/editor/usePageEditorPreview";
import { usePageEditorViewport } from "@/page-builder/editor/usePageEditorViewport";
import { usePageEditorHistory } from "@/page-builder/editor/usePageEditorHistory";
import { usePageEditorPublish } from "@/page-builder/editor/usePageEditorPublish";
import {
  EDITOR_IFRAME_CONFIG,
  EDITOR_INITIAL_UI,
  EDITOR_VIEWPORTS,
  EditorPreviewIframe,
  PreviewThemeProvider,
} from "@/page-builder/editor/editor-preview-frame";
import { ProductLayoutProvider } from "@/page-builder/product/product-context";
import { CollectionLayoutProvider } from "@/page-builder/product/collection-context";
import { getStorefrontThemeStyle } from "@/page-builder/theme";
import {
  applyThemeKitLayout,
  applyThemeKitPalette,
  type StoreThemeKit,
} from "@/page-builder/theme-kits";
import { parseLayoutSlug } from "@/page-builder/layout-slugs";
import type { SitePageData } from "@/page-builder/types";

export default function PageEditor({
  slug,
  storeName,
}: {
  slug: string;
  storeName?: string;
}) {
  const layoutInfo = useMemo(() => parseLayoutSlug(slug), [slug]);
  const shopPreviewTheme = useShopPreviewTheme(slug);
  const draft = usePageEditorDraft(slug);
  const {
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
  } = draft;

  const session = usePageEditorSession({
    slug,
    layoutInfo,
    hydrate,
    setPage,
    clearTimer,
    updateSaveState,
  });
  const preview = usePageEditorPreview(layoutInfo);
  const viewport = usePageEditorViewport();
  const history = usePageEditorHistory({
    slug,
    versionRef,
    savingRef,
    saveStateRef,
    clearTimer,
    collectIssues,
    applyValidation,
    hydrate,
    updateSaveState,
  });
  const publish = usePageEditorPublish({
    slug,
    gateBeforeWrite,
    applyValidation,
    updateSaveState,
    saveStateRef,
    savingRef,
    versionRef,
    setPage,
    setChanges,
    historyOpen: history.historyOpen,
    refreshHistory: history.refreshVersionsSilently,
  });

  const [puckSnapshot, setPuckSnapshot] = useState<EditorPuckSnapshot>(EMPTY_PUCK_SNAPSHOT);
  const [templateOpen, setTemplateOpen] = useState(false);
  const [themePickerOpen, setThemePickerOpen] = useState(false);
  const themePanelTriggeredRef = useRef(false);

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

  const handleApplyThemeKit = useCallback(
    (kit: StoreThemeKit, mode: ThemeKitApplyMode) => {
      const currentData = getCurrentData();
      const base = currentData ?? page?.draft_data;
      if (!base) {
        return;
      }

      const next =
        mode === "palette"
          ? applyThemeKitPalette(base, kit)
          : applyThemeKitLayout(base, kit, {
              storeName,
              title: page?.title || currentData?.root?.props?.title,
            });

      applyTemplateData(next);
      setThemePickerOpen(false);
      toast.success(
        mode === "palette"
          ? `Đã đổi bảng màu sang “${kit.name}”. Xuất bản để cập nhật storefront.`
          : `Đã áp dụng bố cục “${kit.name}” vào bản nháp. Xuất bản để cập nhật storefront.`,
      );
    },
    [applyTemplateData, getCurrentData, page?.draft_data, page?.title, storeName],
  );

  const puckDispatch = puckSnapshot.dispatch;

  const aiLayoutPage = useMemo(
    () => resolveAiLayoutPage(slug, page?.page_type),
    [page?.page_type, slug],
  );
  const pagePuckConfig = useMemo(() => getPuckConfigForPage(aiLayoutPage), [aiLayoutPage]);
  const aiPluginContext = useMemo<AiLayoutPluginContextValue>(
    () => ({
      page: aiLayoutPage,
      pageKey: slug,
      fallbackData: page?.draft_data ?? ({ content: [], root: { props: {} } } as SitePageData),
      getDraftData: getCurrentData,
      onApplyDraft: (nextData) => applyAiLayoutData(nextData),
      onApplyFallback: (nextData) => applyAiLayoutData(nextData, { remount: true }),
    }),
    [aiLayoutPage, applyAiLayoutData, getCurrentData, page?.draft_data, slug],
  );

  const handleSetItemSelector = useCallback(
    (selector: BlockSelector) => {
      puckDispatch?.({
        type: "setUi",
        ui: { itemSelector: selector },
      });
    },
    [puckDispatch],
  );

  const editorOverrides = useMemo(
    () => ({
      header: EditorHeaderBridge,
      iframe: EditorPreviewIframe,
    }),
    [],
  );

  if (session.missingLayout) {
    return (
      <div className="rounded-xl border border-[var(--app-border)] bg-[var(--app-card)] p-8 text-center text-[var(--app-card-foreground)]">
        <h1 className="text-lg font-semibold text-[var(--app-card-foreground)]">
          {layoutTitle(session.missingLayout)}
        </h1>
        <p className="mt-2 text-sm text-[var(--app-muted-foreground)]">
          Bố cục chưa được tạo cho trang <span className="font-mono">{slug}</span>. Tạo bản nháp trống để bắt đầu
          thiết kế.
        </p>
        <button
          type="button"
          onClick={() => void session.handleCreateLayout()}
          disabled={session.creatingLayout}
          className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[var(--app-primary)] px-4 py-2 text-sm font-semibold text-[var(--app-primary-foreground)] hover:bg-[var(--app-primary-hover)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] disabled:opacity-50"
        >
          {session.creatingLayout ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          Tạo bố cục
        </button>
      </div>
    );
  }

  if (session.loadError) {
    return (
      <div className="rounded-xl border border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] p-6 text-sm text-[var(--app-danger)]">
        <p>{session.loadError}</p>
        <button
          type="button"
          onClick={() => void session.handleReload()}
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

  const effectivePreviewTheme = previewTheme ?? (slug === "home" ? null : shopPreviewTheme);
  const themeStyle = getStorefrontThemeStyle(effectivePreviewTheme);
  const templateTarget: TemplatePickerTarget =
    layoutInfo?.pageType === "product"
      ? "product"
      : layoutInfo?.pageType === "collection"
        ? "collection"
        : "home";
  const previewIdentifier = preview.previewProductId || undefined;
  const previewCategoryNumber = preview.previewCategoryId ? Number(preview.previewCategoryId) : null;
  const publishDisabledReason = getPublishDisabledReason(publish.publishing, saveState);
  const saveDisabledReason = getSaveDisabledReason(saveState);
  const infoNote = getEditorInfoNote(page);
  const notice =
    saveState === "conflict" || (saveState === "invalid" && validationIssues.length > 0) ? (
      <EditorNotices
        saveState={saveState}
        validationIssues={validationIssues}
        onReload={() => void session.handleReload()}
      />
    ) : null;

  return (
    <div
      data-testid="puck-preview-frame"
      data-preview-device={viewport.device}
      className="puck-editor-surface fixed inset-0 z-40 flex h-dvh w-full flex-col overflow-hidden bg-[var(--app-card)] text-[var(--app-card-foreground)]"
    >
      <EditorToolbar
        page={page}
        saveState={saveState}
        publishing={publish.publishing}
        changes={changes}
        device={viewport.device}
        snapshot={puckSnapshot}
        layoutInfo={layoutInfo}
        previewProducts={preview.previewProducts}
        previewCategories={preview.previewCategories}
        previewProductId={preview.previewProductId}
        previewCategoryId={preview.previewCategoryId}
        previewCollectionSlug={preview.previewCollectionSlug}
        templateOpen={templateOpen}
        themePickerOpen={themePickerOpen}
        historyOpen={history.historyOpen}
        saveDisabledReason={saveDisabledReason}
        publishDisabledReason={publishDisabledReason}
        infoNote={infoNote}
        notice={notice}
        onDeviceChange={viewport.handleDeviceChange}
        onManualSave={handleManualSave}
        onPublish={() => void publish.handlePublish()}
        onToggleTemplate={() => setTemplateOpen((open) => !open)}
        onToggleThemePicker={() => setThemePickerOpen((open) => !open)}
        onToggleHistory={history.handleToggleHistory}
        onPreviewProductChange={preview.setPreviewProductId}
        onPreviewCategoryChange={preview.handlePreviewCategoryChange}
        onPreviewCollectionChange={preview.setPreviewCollectionSlug}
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
              collectionSlug={preview.previewCollectionSlug}
              isAdminPreview
            >
              <AiLayoutPluginProvider value={aiPluginContext}>
                <EditorPuckBridgeProvider
                  onBridgeChange={handlePuckSnapshot}
                  onViewportReady={viewport.handleViewportReady}
                >
                  <Puck
                    key={editorRevision}
                    config={pagePuckConfig as unknown as Config}
                    data={page.draft_data as unknown as Data}
                    onChange={(next) => handleChange(next as unknown as SitePageData)}
                    plugins={PAGE_EDITOR_PLUGINS}
                    iframe={EDITOR_IFRAME_CONFIG}
                    viewports={EDITOR_VIEWPORTS}
                    ui={EDITOR_INITIAL_UI}
                    height="100%"
                    headerTitle={page.title}
                    metadata={{ pageSlug: slug, pageType: page.page_type }}
                    overrides={editorOverrides}
                  />
                </EditorPuckBridgeProvider>
              </AiLayoutPluginProvider>
            </CollectionLayoutProvider>
          </ProductLayoutProvider>
        </PreviewThemeProvider>
      </div>

      <TemplatePanel
        open={templateOpen}
        target={templateTarget}
        currentData={page.draft_data}
        onApply={applyTemplateData}
        onClose={() => setTemplateOpen(false)}
      />

      <ThemeKitPanel
        open={themePickerOpen && slug === "home"}
        currentTheme={previewTheme}
        storeName={storeName}
        onApply={handleApplyThemeKit}
        onClose={() => setThemePickerOpen(false)}
      />

      <HistoryPanel
        open={history.historyOpen}
        versions={history.versions}
        loading={history.versionsLoading}
        error={history.versionsError}
        publishedVersion={page.published_version}
        restoringVersion={history.restoringVersion}
        onRestore={(version) => void history.handleRestoreVersion(version)}
        onRefresh={() => void history.refreshVersions()}
        onClose={history.closeHistory}
      />
    </div>
  );
}
