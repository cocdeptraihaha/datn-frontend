"use client";

import { ProductReviews as StorefrontProductReviews } from "@/components/storefront/ProductReviews";
import { useProductLayoutContext } from "@/page-builder/product/product-context";
import { blockStyleClassName } from "@/page-builder/components/block-style";
import type { ProductReviewsProps } from "@/page-builder/types";

export default function ProductReviews({
  title = "Đánh giá sản phẩm",
  limit = 10,
  showSummary = true,
  showForm = true,
  spacing,
  alignment,
  size,
  color,
  visibility,
}: ProductReviewsProps) {
  const { product, loading, error, isAdminPreview } = useProductLayoutContext();
  const blockClass = blockStyleClassName({ spacing, alignment, size, color, visibility });

  if (loading) {
    return <div className={`h-20 w-full animate-pulse rounded-xl bg-tenant-background ${blockClass}`.trim()} />;
  }

  if (error || !product) {
    return (
      <p className={`text-sm sf-muted max-sm:break-words max-sm:text-base ${blockClass}`.trim()}>
        {error ? "Không tải được đánh giá sản phẩm." : isAdminPreview ? "Chọn sản phẩm xem trước để hiển thị đánh giá." : "Chưa có sản phẩm."}
      </p>
    );
  }

  return (
    <section aria-label={title || "Đánh giá sản phẩm"} className={`${blockClass} max-sm:mt-2 max-sm:min-w-0`.trim()}>
      <StorefrontProductReviews
        productId={product.id}
        limit={Math.min(Math.max(Number(limit) || 10, 1), 50)}
        showSummary={showSummary}
        showForm={showForm}
        enabled={!isAdminPreview}
      />
    </section>
  );
}
