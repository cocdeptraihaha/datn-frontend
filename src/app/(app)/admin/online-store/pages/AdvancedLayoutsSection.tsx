"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, FolderTree, Loader2, Package, Plus } from "lucide-react";
import {
  COLLECTION_LAYOUT_SLUG,
  PRODUCT_LAYOUT_SLUG,
  parseLayoutSlug,
} from "@/page-builder/layout-slugs";
import type { SitePageSummary } from "@/page-builder/services/site-pages";
import type { PickOption } from "./online-store-pages-model";

type AdvancedLayoutsSectionProps = {
  layoutPages: SitePageSummary[];
  layoutPicker: "category" | "product" | null;
  layoutOptions: PickOption[];
  layoutOptionsLoading: boolean;
  selectedOptionId: string;
  creatingLayoutSlug: string | null;
  onOpenLayoutPicker: (kind: "category" | "product") => void;
  onSelectOption: (value: string) => void;
  onCreatePickedLayout: () => void;
  onClosePicker: () => void;
};

export default function AdvancedLayoutsSection({
  layoutPages,
  layoutPicker,
  layoutOptions,
  layoutOptionsLoading,
  selectedOptionId,
  creatingLayoutSlug,
  onOpenLayoutPicker,
  onSelectOption,
  onCreatePickedLayout,
  onClosePicker,
}: AdvancedLayoutsSectionProps) {
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const extraLayouts = layoutPages.filter(
    (page) => page.slug !== PRODUCT_LAYOUT_SLUG && page.slug !== COLLECTION_LAYOUT_SLUG,
  );
  const pickerLabel = layoutPicker === "category" ? "danh mục" : "sản phẩm";

  return (
    <section
      aria-label="Tùy chọn nâng cao"
      className="rounded-xl border border-[var(--app-border)] bg-[var(--app-card)]"
    >
      <button
        type="button"
        onClick={() => setAdvancedOpen((open) => !open)}
        aria-expanded={advancedOpen}
        className="flex w-full items-start justify-between gap-3 px-5 py-4 text-left"
      >
        <span>
          <span className="block text-base font-semibold text-[var(--app-card-foreground)]">Nâng cao</span>
          <span className="mt-1 block text-xs text-[var(--app-muted-foreground)]">
            Bố cục sản phẩm theo danh mục hoặc theo từng sản phẩm.
          </span>
        </span>
        <ArrowRight
          className={`mt-1 h-4 w-4 shrink-0 text-[var(--app-muted-foreground)] transition-transform ${
            advancedOpen ? "rotate-90" : ""
          }`}
        />
      </button>

      {advancedOpen ? (
        <div className="space-y-4 border-t border-[var(--app-border)] px-5 py-4">
          <p className="text-sm text-[var(--app-muted-foreground)]">
            Bố cục theo danh mục hoặc sản phẩm sẽ được ưu tiên hơn trang chi tiết sản phẩm mặc định.
          </p>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onOpenLayoutPicker("category")}
              aria-expanded={layoutPicker === "category"}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--app-input)] bg-[var(--app-card)] px-3 py-2 text-sm font-medium text-[var(--app-card-foreground)] hover:bg-[var(--app-muted)]"
            >
              <FolderTree className="h-4 w-4" />
              Tạo bố cục theo danh mục
            </button>
            <button
              type="button"
              onClick={() => onOpenLayoutPicker("product")}
              aria-expanded={layoutPicker === "product"}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--app-input)] bg-[var(--app-card)] px-3 py-2 text-sm font-medium text-[var(--app-card-foreground)] hover:bg-[var(--app-muted)]"
            >
              <Package className="h-4 w-4" />
              Tạo bố cục theo sản phẩm
            </button>
          </div>

          {layoutPicker ? (
            <div className="rounded-xl border border-[var(--app-border)] bg-[var(--app-card)] p-4">
              <div className="flex flex-wrap items-end gap-3">
                <label className="text-xs font-medium text-[var(--app-muted-foreground)]">
                  Chọn {pickerLabel}
                  <select
                    aria-label={`Chọn ${pickerLabel}`}
                    value={selectedOptionId}
                    onChange={(event) => onSelectOption(event.target.value)}
                    disabled={layoutOptionsLoading}
                    className="mt-1 block min-w-56 rounded-lg border border-[var(--app-input)] bg-[var(--app-card)] px-3 py-2 text-sm text-[var(--app-card-foreground)]"
                  >
                    <option value="">-- Chọn --</option>
                    {layoutOptions.map((option) => (
                      <option key={option.id} value={option.id}>
                        {option.name}
                      </option>
                    ))}
                  </select>
                </label>
                <button
                  type="button"
                  onClick={onCreatePickedLayout}
                  disabled={!selectedOptionId || creatingLayoutSlug !== null}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--app-primary)] px-3 py-2 text-sm font-semibold text-[var(--app-primary-foreground)] hover:bg-[var(--app-primary-hover)] disabled:opacity-50"
                >
                  {creatingLayoutSlug ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                  Tạo bố cục
                </button>
                <button
                  type="button"
                  onClick={onClosePicker}
                  className="rounded-lg border border-[var(--app-input)] bg-[var(--app-card)] px-3 py-2 text-sm font-medium text-[var(--app-card-foreground)] hover:bg-[var(--app-muted)]"
                >
                  Hủy
                </button>
                {layoutOptionsLoading ? (
                  <span className="flex items-center gap-1.5 text-xs text-[var(--app-muted-foreground)]">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Đang tải...
                  </span>
                ) : null}
              </div>
            </div>
          ) : null}

          {extraLayouts.length > 0 ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {extraLayouts.map((layoutPage) => {
                const info = parseLayoutSlug(layoutPage.slug);
                const label =
                  info?.kind === "product-category"
                    ? `Theo danh mục · #${info.categoryId}`
                    : info?.kind === "product-product"
                      ? `Theo sản phẩm · #${info.productId}`
                      : layoutPage.slug;
                return (
                  <Link
                    key={layoutPage.slug}
                    href={`/admin/online-store/pages/${layoutPage.slug}`}
                    className="group rounded-xl border border-[var(--app-border)] bg-[var(--app-card)] p-4 transition-colors hover:border-[color:color-mix(in_oklab,var(--app-accent-foreground)_25%,transparent)] hover:shadow-sm"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-semibold text-[var(--app-card-foreground)]">{layoutPage.title}</h3>
                      <ArrowRight className="h-4 w-4 text-[var(--app-muted-foreground)] group-hover:text-[var(--app-accent-foreground)]" />
                    </div>
                    <p className="mt-1 text-xs text-[var(--app-muted-foreground)]">{label}</p>
                    <span className="mt-2 inline-flex rounded-full bg-[var(--app-muted)] px-2 py-0.5 text-[11px] text-[var(--app-muted-foreground)]">
                      {layoutPage.slug}
                    </span>
                  </Link>
                );
              })}
            </div>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
