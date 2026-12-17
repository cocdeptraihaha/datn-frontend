"use client";

import { ChevronLeft, ChevronRight, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

export interface TablePaginationProps {
  page: number;
  lastPage: number;
  total: number;
  perPage: number;
  /** Vietnamese noun for the rows, e.g. "sản phẩm". */
  itemLabel: string;
  /** Another page is loading; keeps the buttons disabled and shows a spinner. */
  busy?: boolean;
  onPageChange: (page: number) => void;
}

/**
 * Compact page list: first, last and a window around the current page, with
 * gaps collapsed to "…".
 */
export const pageWindow = (page: number, lastPage: number): Array<number | "gap"> => {
  const visible = new Set<number>([1, lastPage]);
  for (let candidate = page - 1; candidate <= page + 1; candidate += 1) {
    if (candidate >= 1 && candidate <= lastPage) visible.add(candidate);
  }

  const sorted = [...visible].sort((a, b) => a - b);
  const result: Array<number | "gap"> = [];
  let previous = 0;
  for (const candidate of sorted) {
    if (previous > 0 && candidate - previous > 1) result.push("gap");
    result.push(candidate);
    previous = candidate;
  }
  return result;
};

export function TablePagination({
  page,
  lastPage,
  total,
  perPage,
  itemLabel,
  busy = false,
  onPageChange,
}: TablePaginationProps) {
  const first = total === 0 ? 0 : (page - 1) * perPage + 1;
  const last = perPage > 0 ? Math.min(page * perPage, total) : total;

  return (
    <div className="flex flex-col gap-3 border-t border-[var(--app-border)] px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between">
      <p className="text-xs text-[var(--app-muted-foreground)]">
        {total === 0
          ? `Không có ${itemLabel} nào`
          : `Hiển thị ${first}–${last} trong ${total} ${itemLabel}`}
        {busy && <Loader2 className="ml-2 inline h-3.5 w-3.5 animate-spin text-[var(--app-muted-foreground)]" aria-label="Đang tải" />}
      </p>

      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => onPageChange(page - 1)}
          disabled={page <= 1 || busy}
          aria-label="Trang trước"
          className="rounded-lg border border-[var(--app-border)] p-1.5 text-[var(--app-card-foreground)] transition-colors hover:bg-[var(--app-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>

        {pageWindow(page, lastPage).map((entry, index) =>
          entry === "gap" ? (
            <span key={`gap-${index}`} className="px-1 text-xs text-[var(--app-muted-foreground)]">
              …
            </span>
          ) : (
            <button
              key={entry}
              type="button"
              onClick={() => onPageChange(entry)}
              disabled={busy && entry !== page}
              aria-current={entry === page ? "page" : undefined}
              className={cn(
                "min-w-8 rounded-lg border px-2 py-1 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]",
                entry === page
                  ? "border-[var(--app-primary)] bg-[var(--app-primary)] text-[var(--app-primary-foreground)]"
                  : "border-[var(--app-border)] text-[var(--app-muted-foreground)] hover:bg-[var(--app-muted)]",
              )}
            >
              {entry}
            </button>
          ),
        )}

        <button
          type="button"
          onClick={() => onPageChange(page + 1)}
          disabled={page >= lastPage || busy}
          aria-label="Trang sau"
          className="rounded-lg border border-[var(--app-border)] p-1.5 text-[var(--app-card-foreground)] transition-colors hover:bg-[var(--app-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
