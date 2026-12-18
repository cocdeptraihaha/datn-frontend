"use client";

import { Check, AlertCircle } from "lucide-react";
import { useProductLayoutContext, variantStockQuantity } from "@/page-builder/product/product-context";
import { blockStyleClassName } from "@/page-builder/components/block-style";
import type { ProductVariantsProps } from "@/page-builder/types";

export default function ProductVariants({
  title = "Phân loại",
  selectorStyle = "buttons",
  showStock = true,
  showLabels = true,
  spacing,
  alignment,
  size,
  color,
  visibility,
}: ProductVariantsProps) {
  const {
    product,
    loading,
    error,
    variants,
    attributeGroups,
    selectedOptions,
    selectedVariant,
    isOptionAvailable,
    selectOption,
    clearSelection,
    isAdminPreview,
  } = useProductLayoutContext();
  const blockClass = blockStyleClassName({ spacing, alignment, size, color, visibility });

  if (loading) {
    return (
      <div className={`space-y-3 ${blockClass}`.trim()}>
        <div className="h-4 w-28 animate-pulse rounded-full bg-tenant-background" />
        <div className="flex gap-2">
          <div className="h-9 w-20 animate-pulse rounded-xl bg-tenant-background" />
          <div className="h-9 w-20 animate-pulse rounded-xl bg-tenant-background" />
        </div>
      </div>
    );
  }

  if (error || !product) {
    return (
      <p className={`text-sm sf-muted ${blockClass}`.trim()}>
        {error ? "Không tải được biến thể sản phẩm." : isAdminPreview ? "Chọn sản phẩm xem trước để hiển thị biến thể." : "Chưa có sản phẩm."}
      </p>
    );
  }

  const groupEntries = Object.entries(attributeGroups);
  const stock = selectedVariant ? variantStockQuantity(selectedVariant) : null;

  if (groupEntries.length === 0) {
    return (
      <div className={`space-y-2 text-sm sf-muted ${blockClass}`.trim()}>
        <p>{variants.length === 0 ? "Sản phẩm này chưa có biến thể." : "Sản phẩm có một phiên bản."}</p>
        {showStock && selectedVariant ? (
          <p className={`flex items-center gap-1 text-xs font-semibold ${(stock ?? 0) > 0 ? "text-emerald-600" : "text-rose-600"}`}>
            {(stock ?? 0) > 0 ? <Check className="h-4 w-4" /> : <AlertCircle className="h-4 w-4" />}
            {(stock ?? 0) > 0 ? `Còn hàng (${stock} sản phẩm)` : "Tạm hết hàng"}
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <div className={`space-y-4 ${blockClass}`.trim()}>
      <div className="flex items-center justify-between gap-2">
        {showLabels ? (
          <span className="text-xs font-bold uppercase tracking-wider sf-muted">{title}</span>
        ) : (
          <span />
        )}
        <button
          type="button"
          onClick={clearSelection}
          className="text-xs font-medium text-tenant-foreground/70 hover:text-tenant-foreground"
        >
          Bỏ lựa chọn
        </button>
      </div>

      {groupEntries.map(([attributeKey, values]) => (
        <div key={attributeKey} className="space-y-2">
          {showLabels ? (
            <label className="block text-xs font-bold uppercase tracking-wider sf-muted">
              {attributeKey}:{" "}
              <span className="font-semibold text-tenant-foreground">
                {selectedOptions[attributeKey] ?? "Chưa chọn"}
              </span>
            </label>
          ) : null}

          {selectorStyle === "dropdown" ? (
            <select
              aria-label={attributeKey}
              value={selectedOptions[attributeKey] ?? ""}
              onChange={(event) => {
                if (event.target.value) {
                  selectOption(attributeKey, event.target.value);
                }
              }}
              className="w-full max-w-xs rounded-xl border border-tenant-foreground/10 bg-tenant-surface px-3 py-2 text-sm font-semibold text-tenant-foreground outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary"
            >
              <option value="">Chọn {attributeKey}</option>
              {values.map((value) => (
                <option key={value} value={value} disabled={!isOptionAvailable(attributeKey, value)}>
                  {value}
                </option>
              ))}
            </select>
          ) : (
            <div className="flex flex-wrap gap-2">
              {values.map((value) => {
                const isSelected = selectedOptions[attributeKey] === value;
                const available = isOptionAvailable(attributeKey, value);
                return (
                  <button
                    key={value}
                    type="button"
                    onClick={() => selectOption(attributeKey, value)}
                    disabled={!available}
                    aria-pressed={isSelected}
                    className={`rounded-xl border px-4 py-2 text-xs font-semibold transition-all disabled:cursor-not-allowed disabled:opacity-40 ${
                      isSelected
                        ? "border-tenant-primary bg-tenant-primary text-tenant-primary-foreground shadow-sm shadow-tenant-primary/20"
                        : "border-tenant-foreground/10 bg-tenant-surface text-tenant-foreground hover:border-tenant-foreground/20"
                    }`}
                  >
                    {value}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      ))}

      {showStock ? (
        <p
          className={`flex items-center gap-1 text-xs font-semibold ${
            selectedVariant && (stock ?? 0) > 0 ? "text-emerald-600" : "text-rose-600"
          }`}
        >
          {selectedVariant ? (
            (stock ?? 0) > 0 ? (
              <>
                <Check className="h-4 w-4" /> Còn hàng ({stock} sản phẩm)
              </>
            ) : (
              <>
                <AlertCircle className="h-4 w-4" /> Tạm hết hàng
              </>
            )
          ) : (
            <span className="sf-muted">Chọn phiên bản</span>
          )}
        </p>
      ) : null}
    </div>
  );
}
