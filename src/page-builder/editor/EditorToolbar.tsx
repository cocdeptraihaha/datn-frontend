"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import Link from "next/link";
import {
  ArrowLeft,
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  History,
  LayoutTemplate,
  Loader2,
  Monitor,
  Palette,
  PanelLeft,
  PanelRight,
  Redo2,
  Rocket,
  Save,
  Smartphone,
  Tablet,
  Undo2,
} from "lucide-react";
import { usePuck, type PuckAction } from "@puckeditor/core";
import { AppThemeToggle } from "@/components/ui/app-theme";
import { EditorPalette } from "@/page-builder/editor/EditorPalette";
import UnpublishedChanges, {
  type BlockSelector,
} from "@/page-builder/editor/UnpublishedChanges";
import type { LayoutSlugInfo } from "@/page-builder/layout-slugs";
import type { SitePageChange, SitePageRecord } from "@/page-builder/types";

export type EditorSaveState =
  | "loading"
  | "saved"
  | "dirty"
  | "saving"
  | "error"
  | "conflict"
  | "invalid";

export type EditorPreviewDevice = "desktop" | "tablet" | "mobile";

export type PreviewProductOption = {
  id: number;
  name: string;
  categoryId?: number | null;
};

export type PreviewCategoryOption = {
  id: number;
  name: string;
  slug: string;
};

export type EditorPuckSnapshot = {
  dispatch: ((action: PuckAction) => void) | null;
  back: (() => void) | null;
  forward: (() => void) | null;
  hasPast: boolean;
  hasFuture: boolean;
  leftVisible: boolean;
  rightVisible: boolean;
  itemSelectorKey: string | null;
  data: unknown;
};

export const EMPTY_PUCK_SNAPSHOT: EditorPuckSnapshot = {
  dispatch: null,
  back: null,
  forward: null,
  hasPast: false,
  hasFuture: false,
  leftVisible: false,
  rightVisible: false,
  itemSelectorKey: null,
  data: null,
};

export const samePuckSnapshot = (a: EditorPuckSnapshot, b: EditorPuckSnapshot) =>
  a.dispatch === b.dispatch &&
  a.back === b.back &&
  a.forward === b.forward &&
  a.hasPast === b.hasPast &&
  a.hasFuture === b.hasFuture &&
  a.leftVisible === b.leftVisible &&
  a.rightVisible === b.rightVisible &&
  a.itemSelectorKey === b.itemSelectorKey &&
  a.data === b.data;

type PuckBridgeCallbacks = {
  onBridgeChange: (snapshot: EditorPuckSnapshot) => void;
  onViewportReady: (dispatch: ((action: PuckAction) => void) | null) => void;
};

const EditorPuckBridgeContext = createContext<PuckBridgeCallbacks | null>(null);

export function EditorPuckBridgeProvider({
  onBridgeChange,
  onViewportReady,
  children,
}: PuckBridgeCallbacks & { children: ReactNode }) {
  const value = useMemo(
    () => ({ onBridgeChange, onViewportReady }),
    [onBridgeChange, onViewportReady],
  );

  return (
    <EditorPuckBridgeContext.Provider value={value}>{children}</EditorPuckBridgeContext.Provider>
  );
}

export function EditorHeaderBridge() {
  const bridge = useContext(EditorPuckBridgeContext);
  const { dispatch, appState, history } = usePuck();
  const ui = appState?.ui;
  const leftVisible = Boolean(ui?.leftSideBarVisible);
  const rightVisible = Boolean(ui?.rightSideBarVisible);
  const itemSelector = ui?.itemSelector ?? null;
  const itemSelectorKey = itemSelector
    ? `${itemSelector.zone ?? "root:default-zone"}:${itemSelector.index}`
    : null;
  const hasPast = Boolean(history?.hasPast);
  const hasFuture = Boolean(history?.hasFuture);
  const back = history?.back ?? null;
  const forward = history?.forward ?? null;
  const data = appState?.data ?? null;

  const previousSelectorKey = useRef<string | null>(null);

  useEffect(() => {
    if (!dispatch) {
      return;
    }

    if (itemSelectorKey && itemSelectorKey !== previousSelectorKey.current && !rightVisible) {
      dispatch({
        type: "setUi",
        ui: { rightSideBarVisible: true },
        recordHistory: false,
      });
    }

    previousSelectorKey.current = itemSelectorKey;
  }, [dispatch, itemSelectorKey, rightVisible]);

  useEffect(() => {
    if (!bridge) {
      return;
    }
    bridge.onViewportReady(dispatch ?? null);
    return () => bridge.onViewportReady(null);
  }, [bridge, dispatch]);

  useEffect(() => {
    if (!bridge) {
      return;
    }
    bridge.onBridgeChange({
      dispatch: dispatch ?? null,
      back,
      forward,
      hasPast,
      hasFuture,
      leftVisible,
      rightVisible,
      itemSelectorKey,
      data,
    });
  }, [
    back,
    bridge,
    data,
    dispatch,
    forward,
    hasFuture,
    hasPast,
    itemSelectorKey,
    leftVisible,
    rightVisible,
  ]);

  return <></>;
}

const THEME_FIELD_LABEL = "Màu cửa hàng";

export function revealRootThemeFields(dispatch: ((action: PuckAction) => void) | null) {
  dispatch?.({
    type: "setUi",
    ui: { itemSelector: null, rightSideBarVisible: true },
    recordHistory: false,
  });

  if (typeof window === "undefined" || typeof document === "undefined") {
    return;
  }

  let attempts = 0;
  const scrollToTheme = () => {
    const candidates = Array.from(
      document.querySelectorAll<HTMLElement>(
        '[class*="FieldLabel"], label, [class*="SidebarSection"] h2',
      ),
    );
    const match = candidates.find((element) => element.textContent?.trim() === THEME_FIELD_LABEL);
    if (match) {
      match.scrollIntoView?.({ block: "center", behavior: "smooth" });
      return;
    }
    attempts += 1;
    if (attempts <= 4) {
      window.setTimeout(scrollToTheme, 80);
    }
  };

  if (typeof window.requestAnimationFrame === "function") {
    window.requestAnimationFrame(() => {
      window.setTimeout(scrollToTheme, 0);
    });
  } else {
    window.setTimeout(scrollToTheme, 0);
  }
}

const stateLabel: Record<EditorSaveState, string> = {
  loading: "Đang tải",
  saved: "Đã lưu",
  dirty: "Có thay đổi",
  saving: "Đang lưu...",
  error: "Lưu thất bại",
  conflict: "Xung đột phiên bản",
  invalid: "Cần sửa dữ liệu",
};

const stateTitle: Record<EditorSaveState, string> = {
  loading: "Đang tải trang.",
  saved: "Bản nháp đã được lưu.",
  dirty: "Có thay đổi chưa lưu. Bản nháp sẽ tự động lưu.",
  saving: "Đang lưu bản nháp.",
  error: "Không lưu được bản nháp. Kiểm tra kết nối rồi thử lại.",
  conflict: "Bản nháp đã thay đổi ở phiên khác. Hãy tải lại trước khi lưu.",
  invalid: "Bản nháp chưa hợp lệ, cần sửa trước khi lưu hoặc xuất bản.",
};

const deviceOptions: Array<{
  value: EditorPreviewDevice;
  label: string;
  icon: typeof Monitor;
}> = [
  { value: "desktop", label: "Máy tính", icon: Monitor },
  { value: "tablet", label: "Máy tính bảng", icon: Tablet },
  { value: "mobile", label: "Điện thoại", icon: Smartphone },
];

const iconButtonClass =
  "inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-transparent text-[var(--app-card-foreground)] transition-colors hover:bg-[var(--app-accent)] hover:text-[var(--app-accent-foreground)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] disabled:cursor-not-allowed disabled:opacity-45";

const activeIconButtonClass =
  "inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--app-primary)] bg-[var(--app-primary)] text-[var(--app-primary-foreground)] transition-colors hover:bg-[var(--app-primary-hover)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]";

const selectClass =
  "w-full rounded-lg border border-[var(--app-input)] bg-[var(--app-card)] px-2 py-1.5 text-xs font-medium text-[var(--app-card-foreground)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]";

export type EditorToolbarProps = {
  page: SitePageRecord;
  saveState: EditorSaveState;
  publishing: boolean;
  changes: SitePageChange[];
  device: EditorPreviewDevice;
  snapshot: EditorPuckSnapshot;
  layoutInfo: LayoutSlugInfo | null;
  previewProducts: PreviewProductOption[];
  previewCategories: PreviewCategoryOption[];
  previewProductId: string;
  previewCategoryId: string;
  previewCollectionSlug: string;
  templateOpen: boolean;
  themePickerOpen: boolean;
  historyOpen: boolean;
  saveDisabledReason: string | null;
  publishDisabledReason: string | null;
  infoNote: string;
  notice: ReactNode;
  onDeviceChange: (device: EditorPreviewDevice) => void;
  onManualSave: () => void;
  onPublish: () => void;
  onToggleTemplate: () => void;
  onToggleThemePicker: () => void;
  onToggleHistory: () => void;
  onPreviewProductChange: (value: string) => void;
  onPreviewCategoryChange: (value: string) => void;
  onPreviewCollectionChange: (value: string) => void;
  onSetItemSelector: (selector: BlockSelector) => void;
};

export function EditorToolbar({
  page,
  saveState,
  publishing,
  changes,
  device,
  snapshot,
  layoutInfo,
  previewProducts,
  previewCategories,
  previewProductId,
  previewCategoryId,
  previewCollectionSlug,
  templateOpen,
  themePickerOpen,
  historyOpen,
  saveDisabledReason,
  publishDisabledReason,
  infoNote,
  notice,
  onDeviceChange,
  onManualSave,
  onPublish,
  onToggleTemplate,
  onToggleThemePicker,
  onToggleHistory,
  onPreviewProductChange,
  onPreviewCategoryChange,
  onPreviewCollectionChange,
  onSetItemSelector,
}: EditorToolbarProps) {
  const [overflowOpen, setOverflowOpen] = useState(false);
  const overflowMenuRef = useRef<HTMLDivElement>(null);
  const overflowTriggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!overflowOpen) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOverflowOpen(false);
        overflowTriggerRef.current?.focus();
      }
    };
    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as Node | null;
      if (
        target &&
        (overflowMenuRef.current?.contains(target) || overflowTriggerRef.current?.contains(target))
      ) {
        return;
      }
      setOverflowOpen(false);
    };

    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("mousedown", handlePointerDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("mousedown", handlePointerDown);
    };
  }, [overflowOpen]);

  const leftVisible = snapshot.leftVisible;
  const rightVisible = snapshot.rightVisible;
  const canUndo = Boolean(snapshot.hasPast && snapshot.back);
  const canRedo = Boolean(snapshot.hasFuture && snapshot.forward);
  const saveDisabled = saveDisabledReason !== null;
  const publishDisabled = publishDisabledReason !== null;
  const leftPanelLabel = leftVisible ? "Ẩn bảng công cụ" : "Hiện bảng công cụ";
  const rightPanelLabel = rightVisible ? "Ẩn bảng thuộc tính" : "Hiện bảng thuộc tính";

  const toggleLeftPanel = () => {
    snapshot.dispatch?.({
      type: "setUi",
      ui: { leftSideBarVisible: !leftVisible },
      recordHistory: false,
    });
  };

  const toggleRightPanel = () => {
    snapshot.dispatch?.({
      type: "setUi",
      ui: { rightSideBarVisible: !rightVisible },
      recordHistory: false,
    });
  };

  const productOptions = previewProducts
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
    ));

  return (
    <div className="relative z-50 shrink-0" data-testid="editor-toolbar">
      <div
        role="toolbar"
        aria-label="Thanh công cụ chỉnh sửa trang"
        className="flex min-h-11 w-full flex-wrap items-center gap-x-1 gap-y-1 border-b border-[var(--app-border)] bg-[var(--app-card)] px-1.5 py-1 text-[var(--app-card-foreground)]"
      >
        <Link
          href="/admin/online-store/pages"
          aria-label="Danh sách trang"
          title="Danh sách trang"
          className={iconButtonClass}
        >
          <ArrowLeft className="h-4 w-4" aria-hidden />
        </Link>

        <div className="flex shrink-0 items-center gap-0.5" role="group" aria-label="Bảng làm việc">
          <button
            type="button"
            title={leftPanelLabel}
            aria-label={leftPanelLabel}
            aria-pressed={leftVisible}
            disabled={!snapshot.dispatch}
            onClick={toggleLeftPanel}
            className={leftVisible ? activeIconButtonClass : `${iconButtonClass} border-[var(--app-border)]`}
          >
            <PanelLeft className="h-4 w-4" aria-hidden />
          </button>
          <button
            type="button"
            title={rightPanelLabel}
            aria-label={rightPanelLabel}
            aria-pressed={rightVisible}
            disabled={!snapshot.dispatch}
            onClick={toggleRightPanel}
            className={rightVisible ? activeIconButtonClass : `${iconButtonClass} border-[var(--app-border)]`}
          >
            <PanelRight className="h-4 w-4" aria-hidden />
          </button>
        </div>

        <div className="flex min-w-0 flex-1 basis-16 items-center gap-1">
          <div className="min-w-0">
            <h1 className="truncate text-xs font-semibold leading-4 text-[var(--app-card-foreground)] sm:text-sm sm:leading-5">
              {page.title}
            </h1>
            <p className="hidden truncate text-[11px] leading-4 text-[var(--app-muted-foreground)] sm:block">
              {page.slug} · {page.published_version ? "Đã xuất bản" : "Chưa xuất bản"}
            </p>
          </div>
        </div>

        <div
          role="group"
          aria-label="Kích thước xem trước"
          className="flex shrink-0 items-center gap-0.5"
        >
          {deviceOptions.map((option) => {
            const Icon = option.icon;
            const active = device === option.value;
            return (
              <button
                key={option.value}
                type="button"
                aria-pressed={active}
                aria-label={option.label}
                title={option.label}
                onClick={() => onDeviceChange(option.value)}
                className={active ? activeIconButtonClass : iconButtonClass}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden />
              </button>
            );
          })}
        </div>

        <div
          role="group"
          aria-label="Lịch sử thao tác"
          className="flex shrink-0 items-center gap-0.5"
        >
          <button
            type="button"
            aria-label="Hoàn tác"
            title={canUndo ? "Hoàn tác" : "Không có thao tác để hoàn tác"}
            disabled={!canUndo}
            onClick={() => snapshot.back?.()}
            className={iconButtonClass}
          >
            <Undo2 className="h-4 w-4" aria-hidden />
          </button>
          <button
            type="button"
            aria-label="Làm lại"
            title={canRedo ? "Làm lại" : "Không có thao tác để làm lại"}
            disabled={!canRedo}
            onClick={() => snapshot.forward?.()}
            className={iconButtonClass}
          >
            <Redo2 className="h-4 w-4" aria-hidden />
          </button>
        </div>

        <span
          role="status"
          aria-live="polite"
          title={stateTitle[saveState]}
          className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border px-1.5 py-0 text-[10px] font-medium sm:px-2 sm:text-[11px] ${
            saveState === "error" || saveState === "conflict" || saveState === "invalid"
              ? "border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] text-[var(--app-danger)]"
              : saveState === "saved"
                ? "border-[var(--app-success-border)] bg-[var(--app-success-bg)] text-[var(--app-success)]"
                : "border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] text-[var(--app-warning)]"
          }`}
        >
          {saveState === "saving" ? (
            <Loader2 className="hidden h-3 w-3 animate-spin sm:block" aria-hidden />
          ) : saveState === "saved" ? (
            <CheckCircle2 className="hidden h-3 w-3 sm:block" aria-hidden />
          ) : (
            <AlertCircle className="hidden h-3 w-3 sm:block" aria-hidden />
          )}
          {stateLabel[saveState]}
        </span>

        <UnpublishedChanges
          changes={changes}
          data={snapshot.data}
          onSelect={onSetItemSelector}
        />

        <button
          type="button"
          onClick={onManualSave}
          disabled={saveDisabled}
          aria-label="Lưu nháp"
          title={saveDisabledReason ?? "Lưu nháp"}
          aria-describedby={saveDisabledReason ? "editor-save-disabled-reason" : undefined}
          className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-[var(--app-input)] bg-[var(--app-card)] px-2 text-xs font-medium text-[var(--app-card-foreground)] hover:bg-[var(--app-accent)] hover:text-[var(--app-accent-foreground)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] disabled:cursor-not-allowed disabled:opacity-50 sm:px-2.5"
        >
          <Save className="h-3.5 w-3.5" aria-hidden />
          <span className="hidden sm:inline">Lưu nháp</span>
        </button>
        {saveDisabledReason ? (
          <span id="editor-save-disabled-reason" className="sr-only">
            {saveDisabledReason}
          </span>
        ) : null}

        <button
          type="button"
          onClick={onPublish}
          disabled={publishDisabled}
          aria-label="Xuất bản"
          title={publishDisabledReason ?? "Xuất bản trang lên storefront"}
          aria-describedby={publishDisabledReason ? "editor-publish-disabled-reason" : undefined}
          className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg bg-[var(--app-primary)] px-2 text-xs font-semibold text-[var(--app-primary-foreground)] hover:bg-[var(--app-primary-hover)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] disabled:cursor-not-allowed disabled:opacity-50 sm:px-2.5"
        >
          {publishing ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
          ) : (
            <Rocket className="h-3.5 w-3.5" aria-hidden />
          )}
          <span className="hidden sm:inline">Xuất bản</span>
        </button>
        {publishDisabledReason ? (
          <span id="editor-publish-disabled-reason" className="sr-only">
            {publishDisabledReason}
          </span>
        ) : null}

        <AppThemeToggle className="h-8 w-8 rounded-lg" />

        <EditorPalette
          slug={page.slug}
          disabled={!snapshot.dispatch}
          onOpenRoot={() => revealRootThemeFields(snapshot.dispatch)}
        />

        <button
          ref={overflowTriggerRef}
          type="button"
          aria-label="Tùy chọn khác"
          title="Tùy chọn khác"
          aria-haspopup="true"
          aria-expanded={overflowOpen}
          aria-controls="editor-overflow-menu"
          onClick={() => setOverflowOpen((open) => !open)}
          className={`${iconButtonClass} border-[var(--app-border)]`}
        >
          <ChevronDown
            className={`h-4 w-4 transition-transform ${overflowOpen ? "rotate-180" : ""}`}
            aria-hidden
          />
        </button>
      </div>

      {overflowOpen ? (
        <div
          ref={overflowMenuRef}
          id="editor-overflow-menu"
          role="group"
          aria-label="Tùy chọn khác"
          className="absolute right-2 top-full z-[70] mt-1 max-h-[calc(100dvh-4rem)] w-72 max-w-[calc(100vw-1rem)] overflow-y-auto rounded-xl border border-[var(--app-border)] bg-[var(--app-popover)] p-3 text-[var(--app-popover-foreground)] shadow-xl"
        >
          <div className="space-y-2">
            <button
              type="button"
              onClick={() => {
                setOverflowOpen(false);
                onToggleTemplate();
              }}
              aria-expanded={templateOpen}
              className="inline-flex w-full items-center gap-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-card)] px-3 py-2 text-left text-xs font-medium text-[var(--app-card-foreground)] hover:bg-[var(--app-accent)] hover:text-[var(--app-accent-foreground)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]"
            >
              <LayoutTemplate className="h-3.5 w-3.5 shrink-0" aria-hidden />
              Mẫu bố cục
            </button>
            {page.slug === "home" || page.page_type === "home" ? (
              <button
                type="button"
                onClick={() => {
                  setOverflowOpen(false);
                  onToggleThemePicker();
                }}
                aria-expanded={themePickerOpen}
                className="inline-flex w-full items-center gap-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-card)] px-3 py-2 text-left text-xs font-medium text-[var(--app-card-foreground)] hover:bg-[var(--app-accent)] hover:text-[var(--app-accent-foreground)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]"
              >
                <Palette className="h-3.5 w-3.5 shrink-0" aria-hidden />
                Bộ giao diện cửa hàng
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => {
                setOverflowOpen(false);
                onToggleHistory();
              }}
              aria-expanded={historyOpen}
              className="inline-flex w-full items-center gap-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-card)] px-3 py-2 text-left text-xs font-medium text-[var(--app-card-foreground)] hover:bg-[var(--app-accent)] hover:text-[var(--app-accent-foreground)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]"
            >
              <History className="h-3.5 w-3.5 shrink-0" aria-hidden />
              Lịch sử xuất bản
            </button>
          </div>

          {layoutInfo ? (
            <div className="mt-3 space-y-2 border-t border-[var(--app-border)] pt-3">
              <label className="block text-xs text-[var(--app-muted-foreground)]">
                <span className="mb-1 block font-medium">Sản phẩm</span>
                <select
                  aria-label="Xem trước sản phẩm"
                  value={previewProductId}
                  onChange={(event) => onPreviewProductChange(event.target.value)}
                  className={selectClass}
                >
                  <option value="">Chọn sản phẩm</option>
                  {productOptions}
                  {previewProductId &&
                  !previewProducts.some((item) => String(item.id) === previewProductId) ? (
                    <option value={previewProductId}>Sản phẩm #{previewProductId}</option>
                  ) : null}
                </select>
              </label>
              <label className="block text-xs text-[var(--app-muted-foreground)]">
                <span className="mb-1 block font-medium">Danh mục</span>
                <select
                  aria-label="Xem trước danh mục"
                  value={previewCategoryId}
                  onChange={(event) => onPreviewCategoryChange(event.target.value)}
                  className={selectClass}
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
                <label className="block text-xs text-[var(--app-muted-foreground)]">
                  <span className="mb-1 block font-medium">Bộ sưu tập</span>
                  <select
                    aria-label="Xem trước bộ sưu tập"
                    value={previewCollectionSlug}
                    onChange={(event) => onPreviewCollectionChange(event.target.value)}
                    className={selectClass}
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

          <p className="mt-3 border-t border-[var(--app-border)] pt-2 text-[11px] leading-4 text-[var(--app-muted-foreground)]">
            {infoNote}
          </p>
        </div>
      ) : null}

      {notice ? (
        <div className="absolute inset-x-0 top-full z-[60] max-h-[60dvh] overflow-y-auto px-2 pt-1.5">
          {notice}
        </div>
      ) : null}
    </div>
  );
}
