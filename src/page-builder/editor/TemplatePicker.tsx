"use client";

import { useMemo, useState } from "react";
import { Check, LayoutTemplate, X } from "lucide-react";
import { extraPresets } from "@/page-builder/extra";
import { productLayouts } from "@/page-builder/extra/product-layouts";
import type { SitePageData } from "@/page-builder/types";

export type TemplatePickerTarget = "home" | "product" | "collection";

type PresetLike = {
  id: string;
  name: string;
  description: string;
  industry: string;
  home?: SitePageData;
  product?: SitePageData;
  collection?: SitePageData;
};

const cloneData = <T,>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

const presetDataFor = (preset: PresetLike, target: TemplatePickerTarget): SitePageData | null => {
  const data =
    target === "product" ? preset.product : target === "collection" ? preset.collection : preset.home;
  return data ? cloneData(data) : null;
};

export default function TemplatePicker({
  target,
  currentData,
  onApply,
  onClose,
}: {
  target: TemplatePickerTarget;
  currentData: SitePageData | null;
  onApply: (data: SitePageData) => void;
  onClose: () => void;
}) {
  const presets = useMemo<PresetLike[]>(() => {
    const source = (target === "product" ? productLayouts : extraPresets) as unknown as
      | PresetLike[]
      | undefined;
    return Array.isArray(source) ? source : [];
  }, [target]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);

  const selected = presets.find((preset) => preset.id === selectedId) ?? null;

  const apply = () => {
    if (!selected) {
      return;
    }
    const data = presetDataFor(selected, target);
    if (!data) {
      return;
    }
    const title = currentData?.root?.props?.title;
    const theme = target === "product" ? currentData?.root?.props?.theme : undefined;
    const next: SitePageData = {
      ...data,
      root: {
        ...data.root,
        props: {
          ...(data.root?.props ?? {}),
          ...(title === undefined ? {} : { title }),
          ...(theme === undefined ? {} : { theme }),
        },
      },
    };
    onApply(next);
    onClose();
  };

  return (
    <section
      aria-label="Chọn mẫu bố cục"
      className="rounded-xl border border-[var(--app-border)] bg-[var(--app-card)] p-4 text-[var(--app-card-foreground)] shadow-sm"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-[var(--app-card-foreground)]">
            <LayoutTemplate className="h-4 w-4 shrink-0 text-[var(--app-primary)]" />
            Chọn mẫu bố cục
          </h2>
          <p className="mt-0.5 text-xs text-[var(--app-muted-foreground)]">
            Mẫu sẽ thay thế nội dung bản nháp hiện tại. Bạn vẫn có thể chỉnh sửa trước khi lưu.
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng chọn mẫu"
          className="shrink-0 rounded-lg border border-[var(--app-border)] p-1.5 text-[var(--app-muted-foreground)] hover:bg-[var(--app-accent)] hover:text-[var(--app-accent-foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--app-card)]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {presets.length === 0 ? (
        <p className="mt-3 rounded-lg border border-dashed border-[var(--app-border)] bg-[var(--app-muted)] px-3 py-4 text-sm text-[var(--app-muted-foreground)]">
          Chưa có mẫu bố cục khả dụng.
        </p>
      ) : (
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {presets.map((preset) => {
            const hasTarget = Boolean(presetDataFor(preset, target));
            const active = preset.id === selectedId;
            return (
              <button
                key={preset.id}
                type="button"
                disabled={!hasTarget}
                onClick={() => {
                  setSelectedId(preset.id);
                  setConfirming(false);
                }}
                aria-pressed={active}
                className={`rounded-xl border p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--app-card)] disabled:cursor-not-allowed disabled:opacity-50 ${
                  active
                    ? "border-[var(--app-primary)] bg-[var(--app-accent)] text-[var(--app-accent-foreground)] ring-2 ring-[var(--app-primary)]"
                    : "border-[var(--app-border)] bg-[var(--app-card)] text-[var(--app-card-foreground)] hover:border-[var(--app-primary)]"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="min-w-0 break-words text-sm font-semibold">{preset.name}</span>
                  {active ? <Check className="h-4 w-4 shrink-0 text-[var(--app-primary)]" /> : null}
                </div>
                <p
                  className={`mt-1 text-xs ${
                    active
                      ? "text-[var(--app-accent-foreground)]"
                      : "text-[var(--app-muted-foreground)]"
                  }`}
                >
                  {preset.description}
                </p>
                <span className="mt-2 inline-flex rounded-full bg-[var(--app-muted)] px-2 py-0.5 text-[11px] font-medium text-[var(--app-muted-foreground)]">
                  {preset.industry}
                </span>
              </button>
            );
          })}
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
        {selected ? (
          confirming ? (
            <>
              <span className="min-w-0 break-words text-xs font-medium text-[var(--app-warning)]">
                {target === "product"
                  ? `Thay thế toàn bộ nội dung bản nháp bằng mẫu “${selected.name}”? Tiêu đề và bảng màu hiện tại được giữ nguyên.`
                  : `Thay thế toàn bộ nội dung bản nháp bằng mẫu “${selected.name}”?`}
              </span>
              <button
                type="button"
                onClick={() => setConfirming(false)}
                className="shrink-0 rounded-lg border border-[var(--app-border)] bg-[var(--app-card)] px-3 py-1.5 text-xs font-medium text-[var(--app-card-foreground)] hover:bg-[var(--app-accent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--app-card)]"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={apply}
                className="shrink-0 rounded-lg bg-[var(--app-primary)] px-3 py-1.5 text-xs font-semibold text-[var(--app-primary-foreground)] hover:bg-[var(--app-primary-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--app-card)]"
              >
                Áp dụng mẫu
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => setConfirming(true)}
              className="shrink-0 rounded-lg bg-[var(--app-primary)] px-3 py-1.5 text-xs font-semibold text-[var(--app-primary-foreground)] hover:bg-[var(--app-primary-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--app-card)]"
            >
              Dùng mẫu này
            </button>
          )
        ) : null}
      </div>
    </section>
  );
}
