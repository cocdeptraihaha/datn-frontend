"use client";

import { useState } from "react";
import { useProductLayoutContext } from "@/page-builder/product/product-context";
import { buildSpecRows, groupSpecRows } from "@/page-builder/product/product-specs";
import { blockStyleClassName } from "@/page-builder/components/block-style";
import type { ProductSpecsMode, ProductSpecsProps } from "@/page-builder/types";

const modes = ["grouped", "tabs", "accordion", "highlights"] as const;

const resolveMode = (mode?: string): ProductSpecsMode =>
  mode && (modes as readonly string[]).includes(mode) ? (mode as ProductSpecsMode) : "grouped";

const SpecTable = ({ rows }: { rows: { key: string; label: string; value: string }[] }) => (
  <div className="divide-y divide-tenant-foreground/10 text-xs max-sm:text-sm">
    {rows.map((row) => (
      <div key={row.key} className="flex justify-between gap-4 py-2 max-sm:gap-2 max-sm:py-2.5">
        <span className="font-medium sf-muted max-sm:min-w-0 max-sm:break-words">{row.label}</span>
        <span className="text-right font-semibold text-tenant-foreground max-sm:min-w-0 max-sm:break-words">{row.value || "—"}</span>
      </div>
    ))}
  </div>
);

export default function ProductSpecs({
  title = "Thông số kỹ thuật",
  mode,
  emptyText = "Chưa có thông số kỹ thuật cho sản phẩm này.",
  highlightKeys,
  rows: rowSettings,
  spacing,
  alignment,
  size,
  color,
  visibility,
}: ProductSpecsProps) {
  const { product, loading, error, isAdminPreview } = useProductLayoutContext();
  const [activeGroup, setActiveGroup] = useState<string | null>(null);
  const blockClass = blockStyleClassName({ spacing, alignment, size, color, visibility });

  if (loading) {
    return (
      <div className={`space-y-2 ${blockClass}`.trim()}>
        <div className="h-5 w-40 animate-pulse rounded-full bg-tenant-background" />
        <div className="h-24 w-full animate-pulse rounded-2xl bg-tenant-background" />
      </div>
    );
  }

  if (error || !product) {
    return (
      <p className={`text-sm sf-muted max-sm:break-words max-sm:text-base ${blockClass}`.trim()}>
        {error ? "Không tải được thông số sản phẩm." : isAdminPreview ? "Chọn sản phẩm xem trước để hiển thị thông số." : "Chưa có sản phẩm."}
      </p>
    );
  }

  const resolvedMode = resolveMode(mode);
  const rows = buildSpecRows(product.specs, rowSettings);
  const highlightList =
    resolvedMode === "highlights" && Array.isArray(highlightKeys) && highlightKeys.length > 0
      ? highlightKeys
          .map((key) => rows.find((row) => row.key === key))
          .filter((row): row is (typeof rows)[number] => Boolean(row))
      : [];
  const displayRows = highlightList.length > 0 ? highlightList : rows;
  const groups = groupSpecRows(displayRows);

  if (displayRows.length === 0) {
    return (
      <section className={`space-y-3 max-sm:mt-2 max-sm:min-w-0 ${blockClass}`.trim()}>
        {title ? <h3 className="text-lg font-bold text-tenant-foreground max-sm:break-words">{title}</h3> : null}
        <p className="rounded-2xl border border-dashed border-tenant-foreground/10 bg-tenant-surface/70 px-4 py-5 text-sm sf-muted max-sm:break-words max-sm:text-base">
          {emptyText}
        </p>
      </section>
    );
  }

  const selectedGroup =
    groups.find((group) => group.group === activeGroup)?.group ?? groups[0].group;
  const selectedRows = groups.find((group) => group.group === selectedGroup)?.rows ?? [];

  return (
    <section className={`space-y-4 max-sm:mt-2 max-sm:min-w-0 max-sm:space-y-3 ${blockClass}`.trim()}>
      {title ? <h3 className="text-lg font-bold text-tenant-foreground max-sm:break-words">{title}</h3> : null}

      {resolvedMode === "grouped" ? (
        <div className="space-y-4 max-sm:space-y-3">
          {groups.map((group) => (
            <div key={group.group} className="rounded-2xl border border-tenant-foreground/10 bg-tenant-background/80 p-4 max-sm:min-w-0">
              <h4 className="mb-2 text-sm font-bold text-tenant-foreground max-sm:break-words">{group.group}</h4>
              <SpecTable rows={group.rows} />
            </div>
          ))}
        </div>
      ) : null}

      {resolvedMode === "tabs" ? (
        <div className="rounded-2xl border border-tenant-foreground/10 bg-tenant-background/80 p-4 max-sm:min-w-0">
          <div role="tablist" aria-label={title || "Thông số kỹ thuật"} className="no-scrollbar mb-3 flex gap-2 overflow-x-auto max-sm:gap-2.5">
            {groups.map((group) => {
              const isActive = group.group === selectedGroup;
              return (
                <button
                  key={group.group}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setActiveGroup(group.group)}
                  className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary max-sm:inline-flex max-sm:min-h-11 max-sm:min-w-11 max-sm:max-w-full max-sm:items-center max-sm:justify-center max-sm:break-words max-sm:px-3.5 max-sm:text-sm max-sm:leading-snug ${
                    isActive
                      ? "bg-tenant-primary text-tenant-primary-foreground"
                      : "bg-tenant-surface text-tenant-foreground/70 hover:text-tenant-foreground"
                  }`}
                >
                  {group.group}
                </button>
              );
            })}
          </div>
          <div role="tabpanel" aria-label={selectedGroup}>
            <SpecTable rows={selectedRows} />
          </div>
        </div>
      ) : null}

      {resolvedMode === "accordion" ? (
        <div className="space-y-2 max-sm:space-y-2.5">
          {groups.map((group, index) => (
            <details
              key={group.group}
              open={index === 0}
              className="group rounded-2xl border border-tenant-foreground/10 bg-tenant-background/80 max-sm:min-w-0"
            >
              <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3 text-sm font-bold text-tenant-foreground marker:content-none [&::-webkit-details-marker]:hidden max-sm:min-h-12 max-sm:gap-2 max-sm:break-words">
                {group.group}
                <span aria-hidden className="sf-muted transition-transform group-open:rotate-180 max-sm:shrink-0">⌄</span>
              </summary>
              <div className="px-4 pb-4">
                <SpecTable rows={group.rows} />
              </div>
            </details>
          ))}
        </div>
      ) : null}

      {resolvedMode === "highlights" ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 max-sm:gap-2.5">
          {displayRows.map((row) => (
            <div
              key={row.key}
              className="rounded-2xl border border-tenant-foreground/10 bg-tenant-surface p-4 shadow-sm shadow-tenant-foreground/[0.02] max-sm:min-w-0"
            >
              <p className="text-[11px] font-semibold uppercase tracking-wider sf-muted max-sm:break-words max-sm:text-sm">
                {row.label}
              </p>
              <p className="mt-1 break-words text-sm font-bold text-tenant-foreground max-sm:text-base">
                {row.value || "—"}
              </p>
            </div>
          ))}
        </div>
      ) : null}
    </section>
  );
}
