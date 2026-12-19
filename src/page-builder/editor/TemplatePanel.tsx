"use client";

import TemplatePicker, { type TemplatePickerTarget } from "@/page-builder/editor/TemplatePicker";
import type { SitePageData } from "@/page-builder/types";

type TemplatePanelProps = {
  open: boolean;
  target: TemplatePickerTarget;
  currentData: SitePageData;
  onApply: (data: SitePageData) => void;
  onClose: () => void;
};

export default function TemplatePanel({
  open,
  target,
  currentData,
  onApply,
  onClose,
}: TemplatePanelProps) {
  if (!open) {
    return null;
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Chọn mẫu bố cục"
      className="fixed inset-0 z-[80] overflow-y-auto bg-[var(--app-overlay)] p-3 sm:p-6"
    >
      <div className="mx-auto w-full max-w-4xl">
        <TemplatePicker
          target={target}
          currentData={currentData}
          onApply={onApply}
          onClose={onClose}
        />
      </div>
    </div>
  );
}
