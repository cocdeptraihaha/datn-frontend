"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";
import { storefrontThemeDefaults } from "@/lib/storefront-theme";
import { isHexColorValue as isHexColor } from "@/page-builder/site-page-schema";
import {
  contrastRatio,
  themeContrastWarnings,
  themeKeyLabels,
  themeKeys,
  parseStorefrontTheme,
  type StorefrontTheme,
} from "@/page-builder/theme";

type PaletteKey = (typeof themeKeys)[number];

export const readableInkFor = (background: string): "#000000" | "#ffffff" => {
  if (!isHexColor(background)) {
    return "#000000";
  }

  return contrastRatio(background, "#000000") >= contrastRatio(background, "#ffffff")
    ? "#000000"
    : "#ffffff";
};

const PICKER_DEBOUNCE_MS = 150;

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
  const [swatchColor, setSwatchColor] = useState(color ?? fallback);
  const [invalid, setInvalid] = useState(false);
  const [syncedColor, setSyncedColor] = useState<string | undefined>(color);
  const pickerId = useId();
  const pickerRef = useRef<HTMLInputElement>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingRef = useRef<string | null>(null);
  const committedRef = useRef<string | undefined>(color);
  const onChangeRef = useRef(onChange);
  const ink = readableInkFor(swatchColor);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  const clearPendingTimer = useCallback(() => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const emit = useCallback((next: string) => {
    const normalized = next.trim().toUpperCase();
    if (!isHexColor(normalized) || normalized === committedRef.current) {
      return;
    }
    committedRef.current = normalized;
    onChangeRef.current(normalized);
  }, []);

  const flushPending = useCallback(() => {
    clearPendingTimer();
    const pending = pendingRef.current;
    pendingRef.current = null;
    if (pending) {
      emit(pending);
    }
  }, [clearPendingTimer, emit]);

  const scheduleCommit = useCallback(
    (next: string) => {
      pendingRef.current = next;
      clearPendingTimer();
      timerRef.current = setTimeout(() => {
        timerRef.current = null;
        flushPending();
      }, PICKER_DEBOUNCE_MS);
    },
    [clearPendingTimer, flushPending],
  );

  if (color !== syncedColor) {
    setSyncedColor(color);
    setText(color ?? "");
    setSwatchColor(color ?? fallback);
    setInvalid(false);
  }

  useEffect(() => {
    clearPendingTimer();
    pendingRef.current = null;
    committedRef.current = color;
  }, [clearPendingTimer, color]);

  useEffect(() => {
    const input = pickerRef.current;
    if (!input) {
      return;
    }

    const handleNativeChange = () => {
      const next = input.value.trim().toUpperCase();
      if (isHexColor(next)) {
        setText(next);
        setSwatchColor(next);
        setInvalid(false);
        pendingRef.current = next;
      }
      flushPending();
    };

    input.addEventListener("change", handleNativeChange);
    return () => input.removeEventListener("change", handleNativeChange);
  }, [flushPending]);

  useEffect(() => () => clearPendingTimer(), [clearPendingTimer]);

  const emitManualColor = (next: string) => {
    clearPendingTimer();
    pendingRef.current = null;
    setText(next);
    setSwatchColor(next);
    setInvalid(false);
    emit(next);
  };

  const commit = (next: string) => {
    const normalized = next.trim().toUpperCase();
    if (isHexColor(normalized)) {
      emitManualColor(normalized);
    } else {
      clearPendingTimer();
      pendingRef.current = null;
      setText(color ?? "");
      setSwatchColor(color ?? fallback);
      setInvalid(false);
    }
  };

  const handleText = (next: string) => {
    clearPendingTimer();
    pendingRef.current = null;
    setText(next);
    const normalized = next.trim().toUpperCase();
    if (isHexColor(normalized)) {
      setSwatchColor(normalized);
      setInvalid(false);
      emit(normalized);
    } else {
      setInvalid(next.trim().length > 0);
    }
  };

  return (
    <div className="min-w-0 space-y-1.5">
      <input
        ref={pickerRef}
        id={pickerId}
        type="color"
        aria-label={`Chọn ${label}`}
        value={swatchColor}
        disabled={disabled}
        onInput={(event) => {
          const raw = event.currentTarget.value.trim().toUpperCase();
          if (!isHexColor(raw)) {
            setText(raw);
            setInvalid(raw.length > 0);
            return;
          }
          setText(raw);
          setSwatchColor(raw);
          setInvalid(false);
          scheduleCommit(raw);
        }}
        onBlur={() => flushPending()}
        className="peer sr-only"
      />
      <label
        htmlFor={pickerId}
        className={`flex min-h-12 w-full items-center rounded-xl border border-[var(--app-border)] px-3.5 py-2.5 text-sm font-semibold shadow-sm transition-shadow peer-focus-visible:ring-2 peer-focus-visible:ring-[var(--app-focus)] peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-[var(--app-card)] ${
          disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer"
        }`}
        style={{ backgroundColor: swatchColor, color: ink }}
      >
        <span className="min-w-0 break-words">{label}</span>
      </label>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
        <input
          type="text"
          value={text}
          disabled={disabled}
          placeholder="#RRGGBB"
          aria-label={`Mã HEX ${label}`}
          aria-invalid={invalid}
          onChange={(event) => handleText(event.target.value)}
          onBlur={() => commit(text)}
          className={`w-full min-w-0 rounded-lg border bg-[var(--app-card)] px-2.5 py-1.5 font-mono text-xs uppercase text-[var(--app-card-foreground)] outline-none placeholder:text-[var(--app-muted-foreground)] focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] ${
            invalid
              ? "border-[var(--app-danger)] focus:border-[var(--app-danger)]"
              : "border-[var(--app-input)] focus:border-[var(--app-focus)]"
          }`}
        />
        <button
          type="button"
          onClick={() => {
            clearPendingTimer();
            pendingRef.current = null;
            onReset();
          }}
          disabled={disabled || !color}
          title={`Đặt lại ${label}`}
          aria-label={`Đặt lại ${label}`}
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--app-border)] bg-[var(--app-card)] text-[var(--app-muted-foreground)] transition-colors hover:bg-[var(--app-accent)] hover:text-[var(--app-accent-foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--app-card)] disabled:cursor-not-allowed disabled:opacity-40"
        >
          <RotateCcw className="h-4 w-4" />
        </button>
      </div>
      {invalid ? (
        <p role="alert" className="text-[10px] text-[var(--app-danger)]">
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
    <div data-global-theme-controls role="group" aria-label="Bảng màu cửa hàng" className="min-w-0 space-y-3">
      <p className="text-xs text-[var(--app-muted-foreground)]">
        Bảng màu áp dụng cho toàn bộ storefront của shop. Bỏ trống một màu để dùng mặc định.
      </p>

      <div className="grid grid-cols-1 gap-3">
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
              className="h-5 w-5 rounded-full border border-[var(--app-border)]"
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
          className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--app-border)] bg-[var(--app-card)] px-2.5 py-1.5 text-xs font-medium text-[var(--app-card-foreground)] transition-colors hover:bg-[var(--app-accent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--app-card)] disabled:cursor-not-allowed disabled:opacity-40"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Khôi phục mặc định
        </button>
      </div>

      {warnings.length > 0 ? (
        <div
          role="alert"
          className="rounded-lg border border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] px-3 py-2 text-xs text-[var(--app-warning)]"
        >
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