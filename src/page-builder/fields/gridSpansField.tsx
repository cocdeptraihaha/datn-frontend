"use client";

import type { GridColumnSpan, GridSlotName } from "@/page-builder/types";

const slotNames: GridSlotName[] = ["column1", "column2", "column3", "column4"];
const breakpoints = ["mobile", "tablet", "desktop"] as const;
type Breakpoint = (typeof breakpoints)[number];

export type GridSpansFieldProps = {
  value?: Partial<Record<GridSlotName, GridColumnSpan>>;
  onChange: (value: Partial<Record<GridSlotName, GridColumnSpan>> | undefined) => void;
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

export default function GridSpansField({ value, onChange, readOnly }: GridSpansFieldProps) {
  const current = value ?? {};

  const update = (name: GridSlotName, breakpoint: Breakpoint, raw: string) => {
    const next = { ...current };
    const span = { ...(next[name] ?? {}) };
    const clamped = clampSpan(raw);

    if (clamped === undefined) {
      delete span[breakpoint];
    } else {
      span[breakpoint] = clamped;
    }

    if (Object.keys(span).length > 0) {
      next[name] = span;
    } else {
      delete next[name];
    }

    onChange(Object.keys(next).length > 0 ? next : undefined);
  };
  return (
    <div className="space-y-2">
      <p className="text-xs text-[var(--app-muted-foreground)]">
        Độ rộng mỗi cột trên lưới 12 phần. Để trống để dùng tỉ lệ mặc định của preset.
      </p>
      <div className="grid grid-cols-[auto_repeat(3,minmax(0,1fr))] items-center gap-1.5 text-[11px] text-[var(--app-muted-foreground)]">
        <span />
        <span>Mobile</span>
        <span>Tablet</span>
        <span>Desktop</span>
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
                aria-label={`Cột ${index + 1} ${breakpoint}`}
                className="w-full rounded-md border border-[var(--app-input)] bg-[var(--app-card)] px-1.5 py-1 text-center text-xs text-[var(--app-card-foreground)] outline-none placeholder:text-[var(--app-muted-foreground)] focus:border-[var(--app-primary)] focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] disabled:bg-[var(--app-muted)] disabled:text-[var(--app-muted-foreground)]"
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}