"use client";

import { cn } from "@/lib/utils";
import {
  DATE_RANGE_PRESETS,
  getDateRangePreset,
  type DateRange,
  type DateRangePresetId,
} from "@/lib/date-utils";

export function DateRangePresets({
  onSelect,
  tone = "admin",
  className,
  include,
}: {
  onSelect: (range: DateRange) => void;
  tone?: "admin" | "superadmin";
  className?: string;
  include?: DateRangePresetId[];
}) {
  const presets = include
    ? DATE_RANGE_PRESETS.filter((preset) => include.includes(preset.id))
    : DATE_RANGE_PRESETS;

  return (
    <div
      role="group"
      aria-label="Chọn nhanh khoảng ngày"
      className={cn("flex flex-wrap items-center gap-1.5", className)}
    >
      {presets.map((preset) => (
        <button
          key={preset.id}
          type="button"
          onClick={() => onSelect(getDateRangePreset(preset.id))}
          className={
            tone === "superadmin"
              ? "min-h-9 rounded-lg border border-[var(--sa-border)] bg-[var(--sa-panel-raised)] px-2.5 text-xs font-medium text-[var(--sa-text)] transition-colors hover:border-[var(--sa-accent)] hover:text-[var(--sa-accent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sa-accent)]"
              : "rounded-lg border border-[var(--app-border)] bg-[var(--app-card)] px-2.5 py-1.5 text-xs font-semibold text-[var(--app-card-foreground)] transition-colors hover:bg-[var(--app-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]"
          }
        >
          {preset.label}
        </button>
      ))}
    </div>
  );
}

export default DateRangePresets;
