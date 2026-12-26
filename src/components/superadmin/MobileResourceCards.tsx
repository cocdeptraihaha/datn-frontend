"use client";

import { useSyncExternalStore } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ResourceColumn } from "./ui";

const COMPACT_QUERY = "(max-width: 1023px)";
const desktopSnapshot = () => false;
const noSubscription = () => () => {};
const compactSnapshot = () =>
  typeof window !== "undefined" && typeof window.matchMedia === "function" &&
  window.matchMedia(COMPACT_QUERY).matches;

function subscribeToCompactViewport(onChange: () => void) {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return () => {};
  const media = window.matchMedia(COMPACT_QUERY);
  if (typeof media.addEventListener === "function") {
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }
  media.addListener(onChange);
  return () => media.removeListener(onChange);
}

/** Render only the appropriate view, so hidden tables never duplicate actions. */
export function useCompactResource(enabled = true): boolean {
  return useSyncExternalStore(
    enabled ? subscribeToCompactViewport : noSubscription,
    enabled ? compactSnapshot : desktopSnapshot,
    desktopSnapshot,
  );
}

export type MobileResourceLayout = {
  summaryKeys: readonly string[];
  wideKeys?: readonly string[];
  actionsAlwaysVisible?: boolean;
  showRowId?: boolean;
};

type MobileResourceCardsProps<T> = {
  label: string;
  itemLabel: string;
  rows: T[];
  columns: ResourceColumn<T>[];
  rowKey: (row: T, index: number) => string | number;
  layout: MobileResourceLayout;
};

/**
 * Re-use the exact desktop column renderers (including authorization and
 * link/action handlers) in labeled, wrapping mobile fields. Native details
 * keeps the list compact without hiding operations behind horizontal scroll.
 */
export function MobileResourceCards<T>({
  label, itemLabel, rows, columns, rowKey, layout,
}: MobileResourceCardsProps<T>) {
  const byKey = new Map(columns.map((column) => [column.key, column]));
  const summary = layout.summaryKeys.flatMap((key) => {
    const column = byKey.get(key);
    return column && key !== "actions" ? [column] : [];
  });
  const summaryKeys = new Set(summary.map((column) => column.key));
  const details = columns.filter((column) => !summaryKeys.has(column.key) && column.key !== "actions");
  const actions = byKey.get("actions");
  const wideKeys = new Set(layout.wideKeys ?? []);
  const renderFields = (fields: ResourceColumn<T>[], row: T) => (
    <dl className="grid min-w-0 grid-cols-2 gap-x-3 gap-y-2.5">
      {fields.map((column) => (
        <div key={column.key} className={cn("min-w-0", wideKeys.has(column.key) && "col-span-2")}>
          <dt className="mb-1 text-xs font-medium text-[var(--sa-muted)]">{column.header}</dt>
          <dd className="min-w-0 break-words text-sm [overflow-wrap:anywhere]">{column.render(row)}</dd>
        </div>
      ))}
    </dl>
  );
  const renderActions = (row: T) => actions ? (
    <div className="min-w-0 break-words [overflow-wrap:anywhere] [&_button]:min-h-11 [&_button]:max-w-full [&_button]:whitespace-normal [&_a]:min-h-11">
      {actions.render(row)}
    </div>
  ) : null;
  const detailsLabel = actions && !layout.actionsAlwaysVisible ? "Chi tiết & thao tác" : "Thông tin thêm";

  return (
    <section aria-label={label} data-testid="mobile-resource-list" className="min-w-0 rounded-xl border border-[var(--sa-border)] bg-[var(--sa-panel)]">
      <ul className="divide-y divide-[var(--sa-border)]">
        {rows.map((row, index) => {
          const key = rowKey(row, index);
          return (
            <li key={key} className="min-w-0 space-y-3 p-3">
              {layout.showRowId ? (
                <p className="break-all font-mono text-xs font-semibold text-[var(--sa-muted)]">#{key}</p>
              ) : null}
              {renderFields(summary, row)}
              {layout.actionsAlwaysVisible && actions ? renderActions(row) : null}
              {details.length || (actions && !layout.actionsAlwaysVisible) ? (
                <details className="group rounded-lg border border-[var(--sa-border)] bg-[var(--sa-panel-raised)]">
                  <summary
                    aria-label={detailsLabel + " " + itemLabel + " " + key}
                    className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 rounded-lg px-3 text-sm font-medium text-[var(--sa-accent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sa-accent)] [&::-webkit-details-marker]:hidden"
                  >
                    {detailsLabel}
                    <ChevronDown className="h-4 w-4 shrink-0 transition-transform group-open:rotate-180" aria-hidden="true" />
                  </summary>
                  <div className="min-w-0 space-y-3 border-t border-[var(--sa-border)] px-3 py-3">
                    {details.length ? renderFields(details, row) : null}
                    {actions && !layout.actionsAlwaysVisible ? renderActions(row) : null}
                  </div>
                </details>
              ) : null}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
