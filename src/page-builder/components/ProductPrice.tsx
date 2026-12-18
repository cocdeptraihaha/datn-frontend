"use client";

import { useProductLayoutContext } from "@/page-builder/product/product-context";
import { blockStyleClassName } from "@/page-builder/components/block-style";
import type { ProductPriceProps } from "@/page-builder/types";

const formatPrice = new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format;

const alignClass: Record<string, string> = {
  left: "items-start text-left",
  center: "items-center text-center",
  right: "items-end text-right",
};

export default function ProductPrice({
  alignment = "left",
  showCompareAt = true,
  showDiscountBadge = true,
  showTaxNote = false,
  spacing,
  size,
  color,
  visibility,
}: ProductPriceProps) {
  const { product, loading, error, selectedVariant, variants } = useProductLayoutContext();
  const blockClass = blockStyleClassName({ spacing, alignment, size, color, visibility });

  if (loading) {
    return <div className={`h-10 w-48 animate-pulse rounded-lg bg-tenant-background ${blockClass}`.trim()} />;
  }

  if (error || !product) {
    return <p className={`text-sm sf-muted max-sm:break-words max-sm:text-base ${blockClass}`.trim()}>{error ? "Không tải được giá sản phẩm." : "Chưa có sản phẩm."}</p>;
  }

  const needsVariant = variants.length > 0 && !selectedVariant;
  const currentPrice = selectedVariant
    ? Number(selectedVariant.price)
    : Number(product.base_price);
  const comparePrice = selectedVariant?.compare_at_price
    ? Number(selectedVariant.compare_at_price)
    : null;
  const discountPercent =
    comparePrice && comparePrice > currentPrice
      ? Math.round(((comparePrice - currentPrice) / comparePrice) * 100)
      : null;

  return (
    <div className={`flex flex-col gap-1.5 max-sm:mt-2 max-sm:min-w-0 max-sm:gap-1 ${alignClass[alignment] ?? alignClass.left} ${blockClass}`.trim()}>
      <div className="flex flex-wrap items-baseline gap-3 max-sm:gap-x-2 max-sm:gap-y-1">
        {needsVariant ? (
          <span className="text-lg font-semibold sf-muted max-sm:break-words max-sm:text-base max-sm:leading-snug">Chọn phiên bản để xem giá</span>
        ) : (
          <span className="text-3xl font-black text-tenant-foreground max-sm:min-w-0 max-sm:break-words max-sm:leading-tight sm:text-4xl">
            {formatPrice(currentPrice)}
          </span>
        )}
        {showCompareAt && comparePrice !== null && comparePrice > currentPrice ? (
          <span className="text-lg sf-muted line-through max-sm:text-sm">{formatPrice(comparePrice)}</span>
        ) : null}
        {showDiscountBadge && discountPercent !== null && discountPercent > 0 ? (
          <span className="rounded-full bg-rose-50 px-2 py-0.5 text-xs font-bold text-rose-600">
            -{discountPercent}%
          </span>
        ) : null}
      </div>
      {showTaxNote ? (
        <p className="text-[11px] sf-muted max-sm:text-sm max-sm:leading-snug">Giá hiển thị theo chính sách niêm yết của cửa hàng.</p>
      ) : null}
    </div>
  );
}
