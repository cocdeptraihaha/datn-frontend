"use client";

import { AlertCircle, Check } from "lucide-react";
import type { ProductDetail, ProductVariant } from "./types";
import { variantStockQuantity, isActiveVariant } from "./variant-selection";

const priceFormatter = new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" });

interface ProductSummaryProps {
  product: ProductDetail;
  selectedVariant: ProductVariant | null;
  currentPrice: number;
  comparePrice: number | null;
  inStock: boolean;
}

export default function ProductSummary({
  product,
  selectedVariant,
  currentPrice,
  comparePrice,
  inStock,
}: ProductSummaryProps) {
  return (
    <>
      {product.brand && (
        <span className="text-xs font-bold uppercase tracking-wider text-tenant-primary-foreground bg-tenant-primary px-2.5 py-1 rounded-full max-sm:inline-flex max-sm:max-w-full max-sm:break-words max-sm:px-3 max-sm:py-1.5 max-sm:leading-snug">
          {product.brand}
        </span>
      )}

      <h1 className="text-2xl sm:text-3xl font-extrabold text-tenant-foreground tracking-tight max-sm:max-w-full max-sm:break-words max-sm:leading-tight">
        {product.name}
      </h1>

      <div className="flex items-baseline gap-3 py-2 max-sm:flex-wrap max-sm:gap-x-2 max-sm:gap-y-1 max-sm:py-1">
        <span className={`text-3xl sm:text-4xl font-black text-tenant-foreground max-sm:min-w-0 max-sm:break-words ${selectedVariant ? "max-sm:leading-tight" : "max-sm:text-base max-sm:font-semibold max-sm:leading-snug"}`}>
          {selectedVariant
            ? priceFormatter.format(currentPrice)
            : "Chọn phiên bản để xem giá"}
        </span>
        {comparePrice && comparePrice > currentPrice && (
          <span className="text-lg sf-muted line-through max-sm:text-sm">
            {priceFormatter.format(comparePrice)}
          </span>
        )}
      </div>

      <div aria-live="polite" className="text-xs font-semibold flex items-center gap-2 max-sm:flex-wrap max-sm:gap-1.5 max-sm:text-sm max-sm:leading-snug">
        {!selectedVariant ? (
          <span className="sf-muted max-sm:break-words max-sm:text-sm">{(product.variants ?? []).some(isActiveVariant) ? "Chọn phiên bản" : "Chưa có phiên bản đang bán"}</span>
        ) : inStock ? (
          <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-emerald-700 flex items-center gap-1 max-sm:max-w-full max-sm:break-words max-sm:px-3 max-sm:py-1.5">
            <Check className="w-4 h-4 max-sm:shrink-0" /> Còn hàng ({variantStockQuantity(selectedVariant)} sản phẩm)
          </span>
        ) : (
          <span className="rounded-full bg-rose-50 px-2.5 py-1 text-rose-700 flex items-center gap-1 max-sm:max-w-full max-sm:break-words max-sm:px-3 max-sm:py-1.5">
            <AlertCircle className="w-4 h-4 max-sm:shrink-0" /> Tạm hết hàng
          </span>
        )}
      </div>
    </>
  );
}
