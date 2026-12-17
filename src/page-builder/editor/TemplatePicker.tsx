"use client";

import { useMemo, useState } from "react";
import { Check, LayoutTemplate, X } from "lucide-react";
import { extraPresets } from "@/page-builder/extra";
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
    const source = (extraPresets ?? []) as unknown as PresetLike[];
    return Array.isArray(source) ? source : [];
  }, []);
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
    const next: SitePageData = {
      ...data,
      root: {
        ...data.root,
        props: {
          ...(data.root?.props ?? {}),
          ...(title === undefined ? {} : { title }),
        },
      },
    };
    onApply(next);
    onClose();
  };

  return (
    <section
      aria-label="Chọn mẫu bố cục"
      className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <LayoutTemplate className="h-4 w-4 text-emerald-600" />
            Chọn mẫu bố cục
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Mẫu sẽ thay thế nội dung bản nháp hiện tại. Bạn vẫn có thể chỉnh sửa trước khi lưu.
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng chọn mẫu"
          className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-50"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {presets.length === 0 ? (
        <p className="mt-3 rounded-lg border border-dashed border-slate-200 bg-slate-50 px-3 py-4 text-sm text-slate-500">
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
                className={`rounded-xl border p-3 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                  active
                    ? "border-emerald-400 bg-emerald-50/60 ring-2 ring-emerald-100"
                    : "border-slate-200 bg-white hover:border-slate-300"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-slate-900">{preset.name}</span>
                  {active ? <Check className="h-4 w-4 text-emerald-600" /> : null}
                </div>
                <p className="mt-1 text-xs text-slate-500">{preset.description}</p>
                <span className="mt-2 inline-flex rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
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
              <span className="text-xs font-medium text-amber-700">
                Thay thế toàn bộ nội dung bản nháp bằng mẫu “{selected.name}”?
              </span>
              <button
                type="button"
                onClick={() => setConfirming(false)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={apply}
                className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                Áp dụng mẫu
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => setConfirming(true)}
              className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              Dùng mẫu này
            </button>
          )
        ) : null}
      </div>
    </section>
  );
}
