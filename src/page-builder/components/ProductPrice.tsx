"use client";

import { useProductLayoutContext } from "@/page-builder/product/product-context";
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
}: ProductPriceProps) {
  const { product, loading, error, selectedVariant, variants } = useProductLayoutContext();

  if (loading) {
    return <div className="h-10 w-48 animate-pulse rounded-lg bg-slate-100" />;
  }

  if (error || !product) {
    return <p className="text-sm text-slate-500">{error ? "Không tải được giá sản phẩm." : "Chưa có sản phẩm."}</p>;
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
    <div className={`flex flex-col gap-1.5 ${alignClass[alignment] ?? alignClass.left}`}>
      <div className="flex flex-wrap items-baseline gap-3">
        {needsVariant ? (
          <span className="text-lg font-semibold text-slate-500">Chọn phiên bản để xem giá</span>
        ) : (
          <span className="text-3xl font-black text-tenant-foreground sm:text-4xl">
            {formatPrice(currentPrice)}
          </span>
        )}
        {showCompareAt && comparePrice !== null && comparePrice > currentPrice ? (
          <span className="text-lg text-slate-400 line-through">{formatPrice(comparePrice)}</span>
        ) : null}
        {showDiscountBadge && discountPercent !== null && discountPercent > 0 ? (
          <span className="rounded-full bg-rose-50 px-2 py-0.5 text-xs font-bold text-rose-600">
            -{discountPercent}%
          </span>
        ) : null}
      </div>
      {showTaxNote ? (
        <p className="text-[11px] text-slate-400">Giá hiển thị theo chính sách niêm yết của cửa hàng.</p>
      ) : null}
    </div>
  );
}
