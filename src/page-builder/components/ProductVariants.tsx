"use client";

import { Check, AlertCircle } from "lucide-react";
import { useProductLayoutContext, variantStockQuantity } from "@/page-builder/product/product-context";
import { optionColorCode, variantOptionStockLabel } from "@/features/storefront/product/variant-selection";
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
    optionColors,
    selectedOptions,
    selectedVariant,
    isOptionAvailable,
    optionStockState,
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
      <p className={`text-sm sf-muted max-sm:break-words max-sm:text-base ${blockClass}`.trim()}>
        {error ? "Không tải được biến thể sản phẩm." : isAdminPreview ? "Chọn sản phẩm xem trước để hiển thị biến thể." : "Chưa có sản phẩm."}
      </p>
    );
  }

  const groupEntries = Object.entries(attributeGroups);
  const stock = selectedVariant ? variantStockQuantity(selectedVariant) : null;

  if (groupEntries.length === 0) {
    return (
      <div className={`space-y-2 text-sm sf-muted max-sm:text-base ${blockClass}`.trim()}>
        <p>{variants.length === 0 ? "Sản phẩm này chưa có biến thể." : "Sản phẩm có một phiên bản."}</p>
        {showStock && selectedVariant ? (
          <p className={`flex items-center gap-1 text-xs font-semibold max-sm:break-words max-sm:text-sm ${(stock ?? 0) > 0 ? "text-emerald-600" : "text-rose-600"}`}>
            {(stock ?? 0) > 0 ? <Check className="h-4 w-4 max-sm:h-5 max-sm:w-5 max-sm:shrink-0" /> : <AlertCircle className="h-4 w-4 max-sm:h-5 max-sm:w-5 max-sm:shrink-0" />}
            {(stock ?? 0) > 0 ? `Còn hàng (${stock} sản phẩm)` : "Tạm hết hàng"}
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <div className={`space-y-4 max-sm:mt-2 max-sm:min-w-0 max-sm:space-y-3 ${blockClass}`.trim()}>
      <div className="flex items-center justify-between gap-2 max-sm:flex-wrap max-sm:gap-1">
        {showLabels ? (
          <span className="text-xs font-bold uppercase tracking-wider sf-muted max-sm:min-w-0 max-sm:break-words max-sm:text-sm">{title}</span>
        ) : (
          <span />
        )}
        <button
          type="button"
          onClick={clearSelection}
          className="text-xs font-medium text-tenant-foreground/70 hover:text-tenant-foreground max-sm:inline-flex max-sm:min-h-11 max-sm:min-w-11 max-sm:shrink-0 max-sm:items-center max-sm:justify-center max-sm:px-2 max-sm:text-sm max-sm:leading-snug"
        >
          Bỏ lựa chọn
        </button>
      </div>

      {groupEntries.map(([attributeKey, values]) => (
        <div key={attributeKey} className="space-y-2 max-sm:min-w-0 max-sm:space-y-1.5">
          {showLabels ? (
            <label className="block text-xs font-bold uppercase tracking-wider sf-muted max-sm:break-words max-sm:text-sm">
              {attributeKey}:{" "}
              <span className="inline-flex items-center gap-1.5 font-semibold text-tenant-foreground max-sm:break-words">
                {selectorStyle === "dropdown" && selectedOptions[attributeKey] ? (
                  optionColorCode(optionColors, attributeKey, selectedOptions[attributeKey]) ? (
                    <span
                      aria-hidden="true"
                      className="h-3.5 w-3.5 shrink-0 rounded-full border border-tenant-foreground/20"
                      style={{
                        backgroundColor:
                          optionColorCode(optionColors, attributeKey, selectedOptions[attributeKey]) ??
                          undefined,
                      }}
                    />
                  ) : null
                ) : null}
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
              className="w-full max-w-xs rounded-xl border border-tenant-foreground/10 bg-tenant-surface px-3 py-2 text-sm font-semibold text-tenant-foreground outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary max-sm:min-h-12 max-sm:max-w-full max-sm:px-3 max-sm:py-2.5 max-sm:text-base"
            >
              <option value="">Chọn {attributeKey}</option>
              {values.map((value) => {
                const stockState = optionStockState(attributeKey, value);
                const stockLabel = variantOptionStockLabel(stockState);
                const available = isOptionAvailable(attributeKey, value);
                const struckThrough = stockState === "sold_out" || stockState === "sold_out_combination";
                return <option key={value} value={value} disabled={!available} title={stockLabel ?? undefined} className={struckThrough ? "line-through" : undefined}>
                  {value}{available && !struckThrough && stockLabel ? ` – ${stockLabel}` : ""}
                </option>;
              })}
            </select>
          ) : (
            <div className="flex flex-wrap gap-2 max-sm:min-w-0 max-sm:gap-2.5">
              {values.map((value) => {
                const isSelected = selectedOptions[attributeKey] === value;
                const available = isOptionAvailable(attributeKey, value);
                const colorCode = optionColorCode(optionColors, attributeKey, value);
                const stockState = optionStockState(attributeKey, value);
                const stockLabel = variantOptionStockLabel(stockState);
                const struckThrough = stockState === "sold_out" || stockState === "sold_out_combination";
                return (
                  <button
                    key={value}
                    type="button"
                    onClick={() => selectOption(attributeKey, value)}
                    disabled={!available}
                    aria-pressed={isSelected}
                    aria-label={value}
                    title={stockLabel ?? undefined}
                    className={`inline-flex items-center justify-center gap-2 rounded-xl border px-4 py-2 text-xs font-semibold transition-all disabled:cursor-not-allowed disabled:opacity-40 max-sm:inline-flex max-sm:min-h-12 max-sm:min-w-12 max-sm:max-w-full max-sm:items-center max-sm:justify-center max-sm:break-words max-sm:px-4 max-sm:py-2.5 max-sm:text-base max-sm:leading-snug ${
                      isSelected
                        ? "border-tenant-primary bg-tenant-primary text-tenant-primary-foreground shadow-sm shadow-tenant-primary/20"
                        : "border-tenant-foreground/10 bg-tenant-surface text-tenant-foreground hover:border-tenant-foreground/20"
                    }`}
                  >
                    {colorCode ? (
                      <span
                        aria-hidden="true"
                        className="h-4 w-4 shrink-0 rounded-full border border-tenant-foreground/20"
                        style={{ backgroundColor: colorCode }}
                      />
                    ) : null}
                    <span className="min-w-0 text-left">
                      <span className={struckThrough ? "line-through" : undefined}>{value}</span>
                      {available && !struckThrough && stockLabel && <span className="block text-[10px] font-medium leading-snug max-sm:text-xs">{stockLabel}</span>}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      ))}

      {showStock ? (
        <p
          aria-live="polite"
          className={`flex items-center gap-1 text-xs font-semibold max-sm:break-words max-sm:text-sm ${
            selectedVariant && (stock ?? 0) > 0 ? "text-emerald-600" : "text-rose-600"
          }`}
        >
          {selectedVariant ? (
            (stock ?? 0) > 0 ? (
              <>
                <Check className="h-4 w-4 max-sm:h-5 max-sm:w-5 max-sm:shrink-0" /> Còn hàng ({stock} sản phẩm)
              </>
            ) : (
              <>
                <AlertCircle className="h-4 w-4 max-sm:h-5 max-sm:w-5 max-sm:shrink-0" /> Tạm hết hàng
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
