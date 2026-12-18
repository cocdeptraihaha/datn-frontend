"use client";

import { ProductReviews as StorefrontProductReviews } from "@/components/storefront/ProductReviews";
import { useProductLayoutContext } from "@/page-builder/product/product-context";
import type { ProductReviewsProps } from "@/page-builder/types";

export default function ProductReviews({
  title = "Đánh giá sản phẩm",
  limit = 10,
  showSummary = true,
  showForm = true,
}: ProductReviewsProps) {
  const { product, loading, error, isAdminPreview } = useProductLayoutContext();

  if (loading) {
    return <div className="h-20 w-full animate-pulse rounded-xl bg-tenant-background" />;
  }

  if (error || !product) {
    return (
      <p className="text-sm sf-muted">
        {error ? "Không tải được đánh giá sản phẩm." : isAdminPreview ? "Chọn sản phẩm xem trước để hiển thị đánh giá." : "Chưa có sản phẩm."}
      </p>
    );
  }

  return (
    <section aria-label={title || "Đánh giá sản phẩm"}>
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
