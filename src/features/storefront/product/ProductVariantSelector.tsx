"use client";

import { optionColorCode, variantOptionStockLabel, type VariantOptionStockState } from "./variant-selection";

interface ProductVariantSelectorProps {
  attributeGroups: Record<string, string[]>;
  selectedOptions: Record<string, string>;
  optionColors?: Record<string, Record<string, string>> | null;
  isOptionAvailable: (key: string, value: string) => boolean;
  optionStockState: (key: string, value: string) => VariantOptionStockState;
  onSelectOption: (key: string, value: string) => void;
  onReset: () => void;
}

export default function ProductVariantSelector({
  attributeGroups,
  selectedOptions,
  optionColors,
  isOptionAvailable,
  optionStockState,
  onSelectOption,
  onReset,
}: ProductVariantSelectorProps) {
  if (Object.keys(attributeGroups).length === 0) {
    return null;
  }

  return (
    <div className="space-y-4 pt-4 border-t border-tenant-foreground/10 max-sm:space-y-3 max-sm:pt-3">
      <div className="flex justify-end">
        <button
          onClick={onReset}
          className="text-xs font-medium text-tenant-foreground/70 hover:text-tenant-foreground max-sm:inline-flex max-sm:min-h-11 max-sm:min-w-11 max-sm:items-center max-sm:justify-center max-sm:px-2 max-sm:text-sm max-sm:leading-snug"
        >
          Bỏ lựa chọn
        </button>
      </div>
      {Object.entries(attributeGroups).map(([attrKey, values]) => (
        <div key={attrKey} className="space-y-2 max-sm:min-w-0 max-sm:space-y-1.5">
          <label className="text-xs font-bold uppercase tracking-wider sf-muted max-sm:break-words max-sm:text-sm">
            {attrKey}: <span className="text-tenant-foreground font-semibold max-sm:break-words">{selectedOptions[attrKey]}</span>
          </label>
          <div className="flex flex-wrap gap-2 max-sm:min-w-0 max-sm:gap-2.5">
            {values.map((val) => {
              const isSelected = selectedOptions[attrKey] === val;
              const colorCode = optionColorCode(optionColors, attrKey, val);
              const stockState = optionStockState(attrKey, val);
              const stockLabel = variantOptionStockLabel(stockState);
              const available = isOptionAvailable(attrKey, val);
              const struckThrough = stockState === "sold_out" || stockState === "sold_out_combination";
              return (
                <button
                  key={val}
                  onClick={() => onSelectOption(attrKey, val)}
                  disabled={!available}
                  aria-pressed={isSelected}
                  aria-label={val}
                  title={stockLabel ?? undefined}
                  className={`inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold rounded-xl border transition-all disabled:opacity-40 disabled:cursor-not-allowed max-sm:inline-flex max-sm:min-h-12 max-sm:min-w-12 max-sm:max-w-full max-sm:items-center max-sm:justify-center max-sm:break-words max-sm:px-4 max-sm:py-2.5 max-sm:text-base max-sm:leading-snug ${
                    isSelected
                      ? "bg-tenant-primary text-tenant-primary-foreground border-tenant-primary shadow-sm shadow-tenant-primary/20"
                      : "bg-tenant-surface text-tenant-foreground border-tenant-foreground/10 hover:border-tenant-foreground/20"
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
                    <span className={struckThrough ? "line-through" : undefined}>{val}</span>
                    {available && !struckThrough && stockLabel && <span className="block text-[10px] font-medium leading-snug max-sm:text-xs">{stockLabel}</span>}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
