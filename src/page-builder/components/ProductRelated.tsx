"use client";

import { usePathname } from "next/navigation";
import RelatedProductsGrid from "@/features/storefront/product/RelatedProductsGrid";
import { useProductLayoutContext } from "@/page-builder/product/product-context";
import { blockStyleClassName } from "@/page-builder/components/block-style";
import type { ProductRelatedProps } from "@/page-builder/types";

export default function ProductRelated({
  title = "Sản phẩm liên quan",
  source,
  limit = 8,
  columns = 4,
  showPrice = true,
  spacing,
  alignment,
  size,
  color,
  visibility,
}: ProductRelatedProps) {
  const { product, loading, error, isAdminPreview: contextAdmin, identifier } = useProductLayoutContext();
  const blockClass = blockStyleClassName({ spacing, alignment, size, color, visibility });
  const pathname = usePathname() ?? "";
  const isAdminPreview = contextAdmin || pathname.startsWith("/admin");
  const resolvedSource = source ?? "same_category";
  const categorySlug =
    resolvedSource === "latest" ? undefined : product?.category?.slug;

  return (
    <RelatedProductsGrid
      title={title}
      source={resolvedSource}
      categorySlug={categorySlug}
      identifier={identifier}
      productId={product?.id}
      productSlug={product?.slug}
      isAdminPreview={isAdminPreview}
      productLoading={loading}
      productError={error}
      limit={limit}
      columns={columns}
      showPrice={showPrice}
      className={blockClass}
    />
  );
}
