"use client";

import { useState } from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";
import { storefrontThemeDefaults } from "@/lib/storefront-theme";
import { isHexColorValue as isHexColor } from "@/page-builder/site-page-schema";
import {
  themeContrastWarnings,
  themeKeyLabels,
  themeKeys,
  parseStorefrontTheme,
  type StorefrontTheme,
} from "@/page-builder/theme";

type PaletteKey = (typeof themeKeys)[number];

function ColorRow({
  label,
  color,
  fallback,
  disabled,
  onChange,
  onReset,
}: {
  label: string;
  color?: string;
  fallback: string;
  disabled?: boolean;
  onChange: (color: string) => void;
  onReset: () => void;
}) {
  const [text, setText] = useState(color ?? "");
  const [invalid, setInvalid] = useState(false);

  const commit = (next: string) => {
    const valid: boolean = isHexColor(next);
    if (valid) {
      const normalized = next.trim().toUpperCase();
      setText(normalized);
      setInvalid(false);
      onChange(normalized);
    } else {
      setText(color ?? "");
      setInvalid(false);
    }
  };

  const handleText = (next: string) => {
    setText(next);
    const valid: boolean = isHexColor(next);
    if (valid) {
      setInvalid(false);
      onChange(next.trim().toUpperCase());
    } else {
      setInvalid(next.trim().length > 0);
    }
  };
  return (
    <div className="space-y-1">
      <span className="text-xs font-medium text-slate-600">{label}</span>
      <div className="flex items-center gap-1.5">
        <input
          type="color"
          aria-label={`Chọn ${label}`}
          value={color ?? fallback}
          disabled={disabled}
          onChange={(event) => {
            const next = event.target.value.toUpperCase();
            setText(next);
            setInvalid(false);
            onChange(next);
          }}
          className="h-8 w-9 cursor-pointer rounded border border-slate-300 bg-white p-0.5"
        />
        <input
          type="text"
          value={text}
          disabled={disabled}
          placeholder="#RRGGBB"
          aria-label={`Mã HEX ${label}`}
          aria-invalid={invalid}
          onChange={(event) => handleText(event.target.value)}
          onBlur={() => commit(text)}
          className={`w-24 rounded-lg border px-2 py-1.5 font-mono text-xs uppercase text-slate-800 outline-none focus-visible:ring-2 focus-visible:ring-slate-300 ${
            invalid ? "border-red-400 focus:border-red-500" : "border-slate-300 focus:border-slate-400"
          }`}
        />
        <button
          type="button"
          onClick={onReset}
          disabled={disabled || !color}
          title={`Đặt lại ${label}`}
          aria-label={`Đặt lại ${label}`}
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-300 text-slate-500 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>
      </div>
      {invalid ? (
        <p role="alert" className="text-[10px] text-red-600">
          Mã màu phải có dạng #RRGGBB.
        </p>
      ) : null}
    </div>
  );
}
export type ThemeFieldProps = {
  value?: StorefrontTheme | null;
  onChange: (value: StorefrontTheme | undefined) => void;
  readOnly?: boolean;
};

export default function ThemeField({ value, onChange, readOnly }: ThemeFieldProps) {
  const current = parseStorefrontTheme(value) ?? {};
  const warnings = themeContrastWarnings(current);
  const [resetToken, setResetToken] = useState(0);

  const update = (key: PaletteKey, color?: string) => {
    const next: StorefrontTheme = { ...current };
    if (color) {
      next[key] = color;
    } else {
      delete next[key];
    }

    onChange(Object.keys(next).length > 0 ? next : undefined);
  };

  const resetKey = (key: PaletteKey) => {
    update(key);
    setResetToken((token) => token + 1);
  };

  return (
    <div className="space-y-3">
      <p className="text-xs text-slate-500">
        Bảng màu áp dụng cho toàn bộ storefront của shop. Bỏ trống một màu để dùng mặc định.
      </p>

      <div className="grid grid-cols-2 gap-3">
        {themeKeys.map((key) => (
          <ColorRow
            key={`${key}-${resetToken}`}
            label={themeKeyLabels[key]}
            color={current[key]}
            fallback={storefrontThemeDefaults[key]}
            disabled={readOnly}
            onChange={(color) => update(key, color)}
            onReset={() => resetKey(key)}
          />
        ))}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5" aria-hidden>
          {themeKeys.map((key) => (
            <span
              key={key}
              title={themeKeyLabels[key]}
              className="h-5 w-5 rounded-full border border-slate-200"
              style={{ backgroundColor: current[key] ?? storefrontThemeDefaults[key] }}
            />
          ))}
        </div>
        <button
          type="button"
          onClick={() => {
            onChange(undefined);
            setResetToken((token) => token + 1);
          }}
          disabled={readOnly || Object.keys(current).length === 0}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Khôi phục mặc định
        </button>
      </div>

      {warnings.length > 0 ? (
        <div role="alert" className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
          <p className="flex items-center gap-1.5 font-semibold">
            <AlertTriangle className="h-3.5 w-3.5" />
            Cặp màu thiếu tương phản
          </p>
          <ul className="mt-1 list-disc pl-4">
            {warnings.map((warning) => (
              <li key={warning.label}>
                {warning.label}: {warning.ratio.toFixed(2)}:1 (cần tối thiểu 4.5:1)
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}