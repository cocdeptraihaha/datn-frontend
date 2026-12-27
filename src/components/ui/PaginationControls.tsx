"use client";

import { ChevronFirst, ChevronLeft, ChevronRight, ChevronLast } from "lucide-react";
import { cn } from "@/lib/utils";

type Variant = "merchant" | "superadmin" | "storefront";
type PageEntry = number | "gap";

export interface PaginationControlsProps {
  page: number;
  lastPage: number;
  onPageChange: (page: number) => void;
  busy?: boolean;
  label?: string;
  className?: string;
  variant?: Variant;
}

// Keep the number of rendered buttons bounded, even with thousands of pages.
export function pageWindow(page: number, lastPage: number): PageEntry[] {
  if (lastPage < 1) return [];
  const start = Math.max(1, Math.min(page - 1, lastPage - 2));
  const end = Math.min(lastPage, start + 2);
  const visible = [...new Set([1, start, Math.min(start + 1, end), end, lastPage])].sort((a, b) => a - b);
  const result: PageEntry[] = [];
  for (let index = 0; index < visible.length; index++) {
    const current = visible[index];
    const previous = visible[index - 1];
    if (previous !== undefined && current - previous === 2) result.push(previous + 1);
    if (previous !== undefined && current - previous > 2) result.push("gap");
    result.push(current);
  }
  return result;
}

const palette = {
  merchant: {
    button: "border-[var(--app-border)] bg-[var(--app-card)] text-[var(--app-card-foreground)] enabled:hover:bg-[var(--app-muted)] focus-visible:ring-[var(--app-focus)]",
    active: "border-[var(--app-primary)] bg-[var(--app-primary)] text-[var(--app-primary-foreground)] enabled:hover:bg-[var(--app-primary)]",
  },
  superadmin: {
    button: "border-[var(--sa-border)] bg-[var(--sa-panel)] text-[var(--sa-text)] enabled:hover:bg-[var(--sa-panel-raised)] focus-visible:ring-[var(--sa-accent)]",
    active: "border-[var(--sa-accent)] bg-[var(--sa-accent)] text-[var(--sa-on-accent)] enabled:hover:bg-[var(--sa-accent)]",
  },
  storefront: {
    button: "border-tenant-foreground/15 bg-tenant-surface text-tenant-foreground enabled:hover:bg-tenant-background focus-visible:ring-tenant-primary",
    active: "border-tenant-primary bg-tenant-primary text-tenant-primary-foreground enabled:hover:bg-tenant-primary",
  },
};

const base = "inline-flex h-9 min-w-9 @max-[23rem]/pager:min-w-8 shrink-0 items-center justify-center rounded-lg border px-1.5 text-xs font-semibold tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-40";

export function PaginationControls({
  page, lastPage, onPageChange, busy = false, label = "Phân trang", variant = "merchant", className,
}: PaginationControlsProps) {
  if (lastPage <= 1) return null;
  const currentPage = Math.max(1, Math.min(page, lastPage));
  const pages = pageWindow(currentPage, lastPage);
  const compactStart = Math.max(1, Math.min(currentPage - 1, lastPage - 2));
  const theme = palette[variant];
  const buttonStyle = cn(base, theme.button, variant === "storefront" && "h-11 min-w-10");
  const direction = (name: string, target: number, disabled: boolean, Icon: typeof ChevronLeft) => (
    <button
      type="button" aria-label={name} title={name} disabled={busy || disabled}
      onClick={() => onPageChange(target)} className={buttonStyle}
    >
      <Icon aria-hidden="true" className="size-4" />
    </button>
  );

  return (
    <nav
      aria-label={label} aria-busy={busy || undefined}
      className={cn("@container/pager min-w-0 max-w-full", className)}
    >
      <div className={cn("flex flex-wrap items-center justify-center gap-1 @max-[23rem]/pager:gap-0.5", variant !== "storefront" && "sm:justify-end")}>
        <span className="inline-flex shrink-0 gap-1 @max-[23rem]/pager:gap-0.5">
          {direction("Trang đầu", 1, currentPage === 1, ChevronFirst)}
          {direction("Trang trước", currentPage - 1, currentPage === 1, ChevronLeft)}
        </span>
        {pages.map((entry, index) => {
          if (entry === "gap") return <span key={`gap-${index}`} aria-hidden="true" className="px-0.5 text-xs opacity-60">…</span>;
          const selected = entry === currentPage;
          // The first/last arrows already reach boundary pages on compact screens.
          const outsideCompactWindow = entry < compactStart || entry > compactStart + 2;
          return (
            <button
              key={entry} type="button" aria-label={`Trang ${entry}`} title={`Trang ${entry}`}
              aria-current={selected ? "page" : undefined} disabled={busy}
              onClick={() => { if (!selected) onPageChange(entry); }}
              className={cn(buttonStyle, selected && theme.active, outsideCompactWindow && (pages.includes("gap") ? "@max-[23rem]/pager:hidden" : "@max-[18rem]/pager:hidden"))}
            >{entry}</button>
          );
        })}
        <span className="inline-flex shrink-0 gap-1 @max-[23rem]/pager:gap-0.5">
          {direction("Trang sau", currentPage + 1, currentPage === lastPage, ChevronRight)}
          {direction("Trang cuối", lastPage, currentPage === lastPage, ChevronLast)}
        </span>
      </div>
    </nav>
  );
}
