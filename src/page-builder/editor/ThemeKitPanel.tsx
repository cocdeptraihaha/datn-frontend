"use client";

import ThemeKitPicker, { type ThemeKitApplyMode } from "@/page-builder/editor/ThemeKitPicker";
import type { StorefrontTheme } from "@/page-builder/theme";
import type { StoreThemeKit } from "@/page-builder/theme-kits";

type ThemeKitPanelProps = {
  open: boolean;
  currentTheme: StorefrontTheme | null;
  storeName?: string;
  onApply: (kit: StoreThemeKit, mode: ThemeKitApplyMode) => void;
  onClose: () => void;
};

export default function ThemeKitPanel({
  open,
  currentTheme,
  storeName,
  onApply,
  onClose,
}: ThemeKitPanelProps) {
  if (!open) {
    return null;
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Bộ giao diện cửa hàng"
      className="fixed inset-0 z-[80] overflow-y-auto bg-[var(--app-overlay)] p-3 sm:p-6"
    >
      <div className="mx-auto w-full max-w-4xl">
        <ThemeKitPicker
          currentTheme={currentTheme}
          storeName={storeName}
          onApply={onApply}
          onClose={onClose}
        />
      </div>
    </div>
  );
}
