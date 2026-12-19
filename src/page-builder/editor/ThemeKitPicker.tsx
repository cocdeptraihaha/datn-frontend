"use client";

import { useState } from "react";
import { AlertTriangle, Check, LayoutTemplate, Palette, X } from "lucide-react";
import ThemeKitPreview from "@/page-builder/theme-kit-preview";
import {
  findThemeKitByTheme,
  themeKits,
  type StoreThemeKit,
  type StoreThemeKitId,
} from "@/page-builder/theme-kits";
import { themeKeys, themeKeyLabels, type StorefrontTheme } from "@/page-builder/theme";

export type ThemeKitApplyMode = "palette" | "layout";

export type ThemeKitPickerProps = {
  currentTheme?: StorefrontTheme | null;
  storeName?: string | null;
  onApply: (kit: StoreThemeKit, mode: ThemeKitApplyMode) => void;
  onClose: () => void;
};

export default function ThemeKitPicker({
  currentTheme,
  storeName,
  onApply,
  onClose,
}: ThemeKitPickerProps) {
  const activeKit = findThemeKitByTheme(currentTheme);
  const [selectedId, setSelectedId] = useState<StoreThemeKitId>(
    activeKit?.id ?? themeKits[0].id,
  );
  const [confirming, setConfirming] = useState<ThemeKitApplyMode | null>(null);

  const selected = themeKits.find((kit) => kit.id === selectedId) ?? themeKits[0];

  return (
    <section
      aria-label="Đổi bộ giao diện cửa hàng"
      className="rounded-xl border border-[var(--app-border)] bg-[var(--app-card)] p-4 text-[var(--app-card-foreground)] shadow-sm"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-[var(--app-card-foreground)]">
            <Palette className="h-4 w-4 shrink-0 text-[var(--app-primary)]" />
            Bộ giao diện cửa hàng
          </h2>
          <p className="mt-0.5 text-xs text-[var(--app-muted-foreground)]">
            Thay đổi chỉ áp dụng vào bản nháp. Bấm Xuất bản để đưa giao diện lên storefront.
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng bộ giao diện"
          className="shrink-0 rounded-lg border border-[var(--app-border)] p-1.5 text-[var(--app-muted-foreground)] hover:bg-[var(--app-accent)] hover:text-[var(--app-accent-foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--app-card)]"
        >
          <X className="h-4 w-4" aria-hidden />
        </button>
      </div>

      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        {themeKits.map((kit) => {
          const active = kit.id === selectedId;
          const isCurrent = activeKit?.id === kit.id;
          return (
            <button
              key={kit.id}
              type="button"
              onClick={() => {
                setSelectedId(kit.id);
                setConfirming(null);
              }}
              aria-pressed={active}
              className={`min-w-0 rounded-xl border p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--app-card)] ${
                active
                  ? "border-[var(--app-primary)] bg-[var(--app-accent)] text-[var(--app-accent-foreground)] ring-2 ring-[var(--app-primary)]"
                  : "border-[var(--app-border)] bg-[var(--app-card)] text-[var(--app-card-foreground)] hover:border-[var(--app-primary)]"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="min-w-0 break-words text-sm font-semibold">{kit.name}</span>
                {active ? (
                  <Check className="h-4 w-4 shrink-0 text-[var(--app-primary)]" aria-hidden />
                ) : null}
              </div>
              <p
                className={`mt-0.5 text-[11px] ${
                  active ? "text-[var(--app-accent-foreground)]" : "text-[var(--app-muted-foreground)]"
                }`}
              >
                {kit.tagline}
              </p>
              <p
                className={`mt-1 text-xs ${
                  active ? "text-[var(--app-accent-foreground)]" : "text-[var(--app-muted-foreground)]"
                }`}
              >
                {kit.description}
              </p>
              <div className="mt-2 flex items-center gap-1.5">
                {themeKeys.map((key) => (
                  <span
                    key={key}
                    title={themeKeyLabels[key]}
                    className="h-4 w-4 rounded-full border border-[var(--app-border)]"
                    style={{ backgroundColor: kit.palette[key] }}
                  />
                ))}
              </div>
              {isCurrent ? (
                <span className="mt-2 inline-flex rounded-full bg-[var(--app-muted)] px-2 py-0.5 text-[10px] font-medium text-[var(--app-muted-foreground)]">
                  Đang dùng
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      <div className="mt-4 grid gap-4 md:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
        <div className="min-w-0">
          <ThemeKitPreview kit={selected} storeName={storeName} />
          <p className="mt-2 text-[11px] leading-4 text-[var(--app-muted-foreground)]">
            Sản phẩm và danh mục trong bố cục lấy từ dữ liệu thật của cửa hàng sau khi lưu và xuất bản.
          </p>
        </div>

        <div className="min-w-0 space-y-3">
          <div>
            <h3 className="text-sm font-semibold text-[var(--app-card-foreground)]">
              {selected.name}
            </h3>
            <p className="mt-1 text-xs text-[var(--app-muted-foreground)]">{selected.description}</p>
            <div className="mt-2 grid grid-cols-2 gap-1.5 text-[11px] text-[var(--app-muted-foreground)]">
              {themeKeys.map((key) => (
                <span key={key} className="flex min-w-0 items-center gap-1.5">
                  <span
                    className="h-3 w-3 shrink-0 rounded-full border border-[var(--app-border)]"
                    style={{ backgroundColor: selected.palette[key] }}
                  />
                  <span className="truncate">
                    {themeKeyLabels[key]}: {selected.palette[key].toUpperCase()}
                  </span>
                </span>
              ))}
            </div>
          </div>

          {confirming === null ? (
            <div className="space-y-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-muted)] p-3">
              <p className="text-xs font-medium text-[var(--app-card-foreground)]">
                Chọn cách áp dụng bộ giao diện {selected.name}
              </p>
              <p className="text-[11px] leading-4 text-[var(--app-muted-foreground)]">
                Đổi bảng màu giữ nguyên mọi khối nội dung bạn đã tùy chỉnh. Thay bố cục sẽ dùng bố cục
                mẫu cho bản nháp và chỉ xảy ra khi bạn xác nhận.
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setConfirming("palette")}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--app-primary)] px-3 py-1.5 text-xs font-semibold text-[var(--app-primary-foreground)] hover:bg-[var(--app-primary-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--app-card)]"
                >
                  <Palette className="h-3.5 w-3.5" aria-hidden />
                  Đổi bảng màu
                </button>
                <button
                  type="button"
                  onClick={() => setConfirming("layout")}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-card)] px-3 py-1.5 text-xs font-medium text-[var(--app-card-foreground)] hover:bg-[var(--app-accent)] hover:text-[var(--app-accent-foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--app-card)]"
                >
                  <LayoutTemplate className="h-3.5 w-3.5" aria-hidden />
                  Thay bố cục mẫu
                </button>
              </div>
            </div>
          ) : null}

          {confirming === "palette" ? (
            <div className="space-y-2 rounded-xl border border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] p-3 text-xs text-[var(--app-warning)]">
              <p className="font-medium">
                Áp dụng bảng màu “{selected.name}” vào bản nháp? Nội dung hiện tại được giữ nguyên.
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setConfirming(null)}
                  className="rounded-lg border border-[var(--app-border)] bg-[var(--app-card)] px-3 py-1.5 font-medium text-[var(--app-card-foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]"
                >
                  Hủy
                </button>
                <button
                  type="button"
                  onClick={() => onApply(selected, "palette")}
                  className="rounded-lg bg-[var(--app-primary)] px-3 py-1.5 font-semibold text-[var(--app-primary-foreground)] hover:bg-[var(--app-primary-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]"
                >
                  Xác nhận đổi bảng màu
                </button>
              </div>
            </div>
          ) : null}

          {confirming === "layout" ? (
            <div
              role="alert"
              className="space-y-2 rounded-xl border border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] p-3 text-xs text-[var(--app-warning)]"
            >
              <p className="flex items-start gap-1.5 font-medium">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
                <span>
                  Thay thế toàn bộ nội dung bản nháp hiện tại bằng bố cục mẫu “{selected.name}”? Tiêu đề
                  và banner cửa hàng được giữ nguyên; thay đổi chỉ nằm ở bản nháp và chưa xuất bản.
                </span>
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setConfirming(null)}
                  className="rounded-lg border border-[var(--app-border)] bg-[var(--app-card)] px-3 py-1.5 font-medium text-[var(--app-card-foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]"
                >
                  Hủy
                </button>
                <button
                  type="button"
                  onClick={() => onApply(selected, "layout")}
                  className="rounded-lg bg-[var(--app-primary)] px-3 py-1.5 font-semibold text-[var(--app-primary-foreground)] hover:bg-[var(--app-primary-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]"
                >
                  Xác nhận thay bố cục
                </button>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}
