"use client";

import type { GridColumnSpan, GridSlotName } from "@/page-builder/types";

const slotNames: GridSlotName[] = ["column1", "column2", "column3", "column4"];
const breakpoints = ["mobile", "tablet", "desktop"] as const;
type Breakpoint = (typeof breakpoints)[number];

const breakpointLabels: Record<Breakpoint, string> = {
  mobile: "Điện thoại",
  tablet: "Máy tính bảng",
  desktop: "Máy tính",
};

export type GridSpansFieldProps = {
  value?: Partial<Record<GridSlotName, GridColumnSpan>>;
  onChange: (value: Partial<Record<GridSlotName, GridColumnSpan>> | undefined) => void;
  readOnly?: boolean;
};

export type GridColumnSpanFieldProps = {
  label?: string;
  value?: GridColumnSpan;
  onChange: (value: GridColumnSpan | undefined) => void;
  readOnly?: boolean;
};

const clampSpan = (raw: string): number | undefined => {
  if (raw === "") {
    return undefined;
  }

  const parsed = Number(raw);
  if (!Number.isFinite(parsed)) {
    return undefined;
  }

  return Math.min(Math.max(Math.round(parsed), 1), 12);
};

const updateSpan = (
  current: GridColumnSpan | undefined,
  breakpoint: Breakpoint,
  raw: string,
): GridColumnSpan | undefined => {
  const span = { ...(current ?? {}) };
  const clamped = clampSpan(raw);

  if (clamped === undefined) {
    delete span[breakpoint];
  } else {
    span[breakpoint] = clamped;
  }

  return Object.keys(span).length > 0 ? span : undefined;
};

const inputClassName =
  "w-full rounded-md border border-[var(--app-input)] bg-[var(--app-card)] px-1.5 py-1 text-center text-xs text-[var(--app-card-foreground)] outline-none placeholder:text-[var(--app-muted-foreground)] focus:border-[var(--app-primary)] focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] disabled:bg-[var(--app-muted)] disabled:text-[var(--app-muted-foreground)]";

export function GridColumnSpanField({ label, value, onChange, readOnly }: GridColumnSpanFieldProps) {
  const current = value ?? {};
  const title = label ?? "Cột";

  return (
    <div className="space-y-1.5">
      {label ? (
        <p className="text-xs font-medium text-[var(--app-card-foreground)]">{label}</p>
      ) : null}
      <div className="grid grid-cols-3 gap-1.5 text-[11px] text-[var(--app-muted-foreground)]">
        {breakpoints.map((breakpoint) => (
          <label key={breakpoint} className="block space-y-1">
            <span className="block">{breakpointLabels[breakpoint]}</span>
            <input
              type="number"
              min={1}
              max={12}
              disabled={readOnly}
              value={current[breakpoint] ?? ""}
              onChange={(event) =>
                onChange(updateSpan(current, breakpoint, event.target.value))
              }
              aria-label={`${title} ${breakpointLabels[breakpoint]}`}
              className={inputClassName}
            />
          </label>
        ))}
      </div>
    </div>
  );
}

export default function GridSpansField({ value, onChange, readOnly }: GridSpansFieldProps) {
  const current = value ?? {};

  const update = (name: GridSlotName, breakpoint: Breakpoint, raw: string) => {
    const next = { ...current };
    const span = updateSpan(next[name], breakpoint, raw);

    if (span) {
      next[name] = span;
    } else {
      delete next[name];
    }

    onChange(Object.keys(next).length > 0 ? next : undefined);
  };
  return (
    <div className="space-y-2">
      <p className="text-xs text-[var(--app-muted-foreground)]">
        Mỗi cột dùng 12 phần. Để trống để dùng tỉ lệ mặc định của bố cục.
      </p>
      <div className="grid grid-cols-[auto_repeat(3,minmax(0,1fr))] items-center gap-1.5 text-[11px] text-[var(--app-muted-foreground)]">
        <span />
        {breakpoints.map((breakpoint) => (
          <span key={breakpoint}>{breakpointLabels[breakpoint]}</span>
        ))}
        {slotNames.map((name, index) => (
          <div key={name} className="contents">
            <span className="whitespace-nowrap font-medium text-[var(--app-card-foreground)]">Cột {index + 1}</span>
            {breakpoints.map((breakpoint) => (
              <input
                key={breakpoint}
                type="number"
                min={1}
                max={12}
                disabled={readOnly}
                value={current[name]?.[breakpoint] ?? ""}
                onChange={(event) => update(name, breakpoint, event.target.value)}
                aria-label={`Cột ${index + 1} ${breakpointLabels[breakpoint]}`}
                className={inputClassName}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
