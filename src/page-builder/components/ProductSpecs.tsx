"use client";

import { useState } from "react";
import { useProductLayoutContext } from "@/page-builder/product/product-context";
import { buildSpecRows, groupSpecRows } from "@/page-builder/product/product-specs";
import type { ProductSpecsMode, ProductSpecsProps } from "@/page-builder/types";

const modes = ["grouped", "tabs", "accordion", "highlights"] as const;

const resolveMode = (mode?: string): ProductSpecsMode =>
  mode && (modes as readonly string[]).includes(mode) ? (mode as ProductSpecsMode) : "grouped";

const SpecTable = ({ rows }: { rows: { key: string; label: string; value: string }[] }) => (
  <div className="divide-y divide-slate-200 text-xs">
    {rows.map((row) => (
      <div key={row.key} className="flex justify-between gap-4 py-2">
        <span className="font-medium text-slate-500">{row.label}</span>
        <span className="text-right font-semibold text-tenant-foreground">{row.value || "—"}</span>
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
}: ProductSpecsProps) {
  const { product, loading, error, isAdminPreview } = useProductLayoutContext();
  const [activeGroup, setActiveGroup] = useState<string | null>(null);

  if (loading) {
    return (
      <div className="space-y-2">
        <div className="h-5 w-40 animate-pulse rounded-full bg-slate-100" />
        <div className="h-24 w-full animate-pulse rounded-2xl bg-slate-100" />
      </div>
    );
  }

  if (error || !product) {
    return (
      <p className="text-sm text-slate-500">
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
      <section className="space-y-3">
        {title ? <h3 className="text-lg font-bold text-tenant-foreground">{title}</h3> : null}
        <p className="rounded-2xl border border-dashed border-slate-200 bg-white/70 px-4 py-5 text-sm text-slate-400">
          {emptyText}
        </p>
      </section>
    );
  }

  const selectedGroup =
    groups.find((group) => group.group === activeGroup)?.group ?? groups[0].group;
  const selectedRows = groups.find((group) => group.group === selectedGroup)?.rows ?? [];

  return (
    <section className="space-y-4">
      {title ? <h3 className="text-lg font-bold text-tenant-foreground">{title}</h3> : null}

      {resolvedMode === "grouped" ? (
        <div className="space-y-4">
          {groups.map((group) => (
            <div key={group.group} className="rounded-2xl border border-slate-200/70 bg-slate-50/80 p-4">
              <h4 className="mb-2 text-sm font-bold text-tenant-foreground">{group.group}</h4>
              <SpecTable rows={group.rows} />
            </div>
          ))}
        </div>
      ) : null}

      {resolvedMode === "tabs" ? (
        <div className="rounded-2xl border border-slate-200/70 bg-slate-50/80 p-4">
          <div role="tablist" aria-label={title || "Thông số kỹ thuật"} className="no-scrollbar mb-3 flex gap-2 overflow-x-auto">
            {groups.map((group) => {
              const isActive = group.group === selectedGroup;
              return (
                <button
                  key={group.group}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setActiveGroup(group.group)}
                  className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary ${
                    isActive
                      ? "bg-tenant-primary text-tenant-primary-foreground"
                      : "bg-white text-slate-600 hover:text-tenant-primary"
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
        <div className="space-y-2">
          {groups.map((group, index) => (
            <details
              key={group.group}
              open={index === 0}
              className="group rounded-2xl border border-slate-200/70 bg-slate-50/80"
            >
              <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3 text-sm font-bold text-tenant-foreground marker:content-none [&::-webkit-details-marker]:hidden">
                {group.group}
                <span aria-hidden className="text-slate-400 transition-transform group-open:rotate-180">⌄</span>
              </summary>
              <div className="px-4 pb-4">
                <SpecTable rows={group.rows} />
              </div>
            </details>
          ))}
        </div>
      ) : null}

      {resolvedMode === "highlights" ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {displayRows.map((row) => (
            <div
              key={row.key}
              className="rounded-2xl border border-slate-200/70 bg-white p-4 shadow-sm shadow-slate-900/[0.02]"
            >
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                {row.label}
              </p>
              <p className="mt-1 break-words text-sm font-bold text-tenant-foreground">
                {row.value || "—"}
              </p>
            </div>
          ))}
        </div>
      ) : null}
    </section>
  );
}
