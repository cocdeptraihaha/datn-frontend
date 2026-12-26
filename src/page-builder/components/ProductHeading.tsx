"use client";

import { createElement } from "react";

import Link from "next/link";
import { Loader2 } from "lucide-react";
import { useProductLayoutContext } from "@/page-builder/product/product-context";
import { blockStyleClassName } from "@/page-builder/components/block-style";
import type { ProductHeadingProps } from "@/page-builder/types";
import { headingTypographyClassName, resolveHeadingLevel } from "./text-typography";

const alignClass: Record<string, string> = {
  left: "items-start text-left",
  center: "items-center text-center",
  right: "items-end text-right",
};

export default function ProductHeading({
  eyebrow,
  alignment = "left",
  headingLevel = "h1",
  headingSize,
  headingWeight,
  showBrand = true,
  showRating = true,
  showSku = false,
  spacing,
  size,
  color,
  visibility,
}: ProductHeadingProps) {
  const { product, loading, error, isAdminPreview, selectedVariant, variants } =
    useProductLayoutContext();
  const blockClass = blockStyleClassName({ spacing, alignment, size, color, visibility });

  if (loading) {
    return (
      <div className={`space-y-3 ${blockClass}`.trim()}>
        <div className="h-4 w-24 animate-pulse rounded-full bg-tenant-background" />
        <div className="h-8 w-2/3 animate-pulse rounded-lg bg-tenant-background" />
      </div>
    );
  }

  if (error) {
    return <p className={`text-sm sf-muted max-sm:text-base ${blockClass}`.trim()}>Không tải được thông tin sản phẩm.</p>;
  }

  if (!product) {
    return (
      <p className={`flex items-center gap-2 text-sm sf-muted max-sm:break-words max-sm:text-base ${blockClass}`.trim()}>
        {isAdminPreview ? <Loader2 className="h-4 w-4" /> : null}
        {isAdminPreview ? "Chọn sản phẩm xem trước để hiển thị tiêu đề." : "Chưa có sản phẩm."}
      </p>
    );
  }

  const headingTag = resolveHeadingLevel(headingLevel, "h1");
  const headingClass = headingTypographyClassName({ headingSize, headingWeight }, { size: "text-2xl sm:text-3xl", weight: "font-extrabold" });
  const sku = selectedVariant?.sku ?? variants[0]?.sku;
  const topText = eyebrow?.trim();
  const category = product.category;

  return (
    <div className={`flex flex-col gap-2 max-sm:mt-2 max-sm:min-w-0 ${alignClass[alignment] ?? alignClass.left} ${blockClass}`.trim()}>
      <div className="flex flex-wrap items-center gap-2 max-sm:min-w-0">
        {topText ? (
          <span className="max-sm:max-w-full max-sm:break-words rounded-full bg-tenant-primary px-2.5 py-1 text-xs font-bold uppercase tracking-wider text-tenant-primary-foreground">
            {topText}
          </span>
        ) : showBrand && product.brand ? (
          <span className="max-sm:max-w-full max-sm:break-words rounded-full bg-tenant-primary px-2.5 py-1 text-xs font-bold uppercase tracking-wider text-tenant-primary-foreground">
            {product.brand}
          </span>
        ) : null}

        {showRating && category ? (
          category.slug ? (
            <Link
              href={`/collections/${category.slug}`}
              className="rounded-full bg-tenant-background px-2.5 py-1 text-xs font-semibold text-tenant-foreground underline-offset-4 transition-colors hover:underline max-sm:inline-flex max-sm:min-h-11 max-sm:min-w-11 max-sm:max-w-full max-sm:items-center max-sm:break-words max-sm:px-3 max-sm:text-sm max-sm:leading-snug"
            >
              {category.name}
            </Link>
          ) : (
            <span className="max-sm:max-w-full max-sm:break-words rounded-full bg-tenant-background px-2.5 py-1 text-xs font-semibold sf-muted max-sm:px-3 max-sm:py-1.5 max-sm:text-sm max-sm:leading-snug">
              {category.name}
            </span>
          )
        ) : null}
      </div>

      {createElement(headingTag, { className: `max-w-full break-words [overflow-wrap:anywhere] tracking-tight text-tenant-foreground max-sm:max-w-full max-sm:break-words max-sm:leading-tight ${headingClass}` }, product.name)}

      {showSku && sku ? (
        <p className="font-mono text-xs sf-muted max-sm:break-words max-sm:text-sm">
          SKU: <span className="font-semibold text-tenant-foreground">{sku}</span>
        </p>
      ) : null}
    </div>
  );
}
