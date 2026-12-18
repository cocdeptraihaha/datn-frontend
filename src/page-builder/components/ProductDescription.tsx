"use client";

import { useState } from "react";
import { useProductLayoutContext } from "@/page-builder/product/product-context";
import { blockStyleClassName } from "@/page-builder/components/block-style";
import type { ProductDescriptionProps } from "@/page-builder/types";

export default function ProductDescription({
  title = "Mô tả sản phẩm",
  maxLines = 6,
  collapsible = false,
  defaultExpanded = true,
  emptyText = "Chưa có mô tả chi tiết cho sản phẩm này.",
  spacing,
  alignment,
  size,
  color,
  visibility,
}: ProductDescriptionProps) {
  const { product, loading, error, isAdminPreview } = useProductLayoutContext();
  const [expanded, setExpanded] = useState(defaultExpanded);
  const blockClass = blockStyleClassName({ spacing, alignment, size, color, visibility });

  if (loading) {
    return (
      <div className={`space-y-2 ${blockClass}`.trim()}>
        <div className="h-5 w-40 animate-pulse rounded-full bg-tenant-background" />
        <div className="h-3 w-full animate-pulse rounded-full bg-tenant-background" />
        <div className="h-3 w-2/3 animate-pulse rounded-full bg-tenant-background" />
      </div>
    );
  }

  if (error || !product) {
    return (
      <p className={`text-sm sf-muted max-sm:break-words max-sm:text-base ${blockClass}`.trim()}>
        {error ? "Không tải được mô tả sản phẩm." : isAdminPreview ? "Chọn sản phẩm xem trước để hiển thị mô tả." : "Chưa có sản phẩm."}
      </p>
    );
  }

  const safeMaxLines = Math.min(Math.max(Math.round(Number(maxLines) || 6), 1), 100);
  const content = product.description?.trim() ? product.description : emptyText;
  const clamped = collapsible && !expanded;

  return (
    <section className={`space-y-3 max-sm:mt-2 max-sm:min-w-0 ${blockClass}`.trim()}>
      {title ? <h3 className="text-lg font-bold text-tenant-foreground max-sm:break-words">{title}</h3> : null}
      <div
        className="prose prose-sm whitespace-pre-line leading-relaxed sf-muted max-sm:break-words max-sm:text-base"
        style={
          clamped
            ? {
                display: "-webkit-box",
                WebkitLineClamp: safeMaxLines,
                WebkitBoxOrient: "vertical",
                overflow: "hidden",
              }
            : undefined
        }
      >
        {content}
      </div>
      {collapsible ? (
        <button
          type="button"
          onClick={() => setExpanded((value) => !value)}
          className="text-xs font-semibold text-tenant-foreground underline-offset-4 hover:underline max-sm:inline-flex max-sm:min-h-11 max-sm:min-w-11 max-sm:items-center max-sm:px-1 max-sm:text-sm"
        >
          {expanded ? "Thu gọn" : "Xem thêm"}
        </button>
      ) : null}
    </section>
  );
}
