"use client";

import { usePathname } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { ShoppingBag } from "lucide-react";
import api from "@/lib/api";
import { unwrapList } from "@/lib/apiEnvelope";
import { queryKeys } from "@/lib/query-keys";
import ProductCard, { type ProductData } from "@/components/storefront/ProductCard";
import { useProductLayoutContext } from "@/page-builder/product/product-context";
import { blockStyleClassName } from "@/page-builder/components/block-style";
import type { ProductRelatedProps } from "@/page-builder/types";

const gridColumns: Record<number, string> = {
  1: "grid-cols-1",
  2: "grid-cols-1 sm:grid-cols-2",
  3: "grid-cols-2 sm:grid-cols-3",
  4: "grid-cols-2 sm:grid-cols-3 lg:grid-cols-4",
};

export default function ProductRelated({
  title = "Sản phẩm liên quan",
  source = "same_category",
  limit = 8,
  columns = 4,
  showPrice = true,
  spacing,
  alignment,
  size,
  color,
  visibility,
}: ProductRelatedProps) {
  const { product, loading: productLoading, isAdminPreview: contextAdmin } = useProductLayoutContext();
  const blockClass = blockStyleClassName({ spacing, alignment, size, color, visibility });
  const pathname = usePathname() ?? "";
  const isAdminPreview = contextAdmin || pathname.startsWith("/admin");
  const safeLimit = Math.min(Math.max(Number(limit) || 8, 1), 24);
  const safeColumns = Math.min(Math.max(Math.round(Number(columns) || 4), 1), 4);
  const categorySlug =
    source === "latest" ? undefined : product?.category?.slug;
  const params = isAdminPreview
    ? { per_page: safeLimit + 1, is_active: 1, category_slug: categorySlug }
    : { per_page: safeLimit + 1, sort: "latest", category_slug: categorySlug };

  const query = useQuery({
    queryKey: isAdminPreview
      ? [...queryKeys.adminProducts(params), "related"]
      : [...queryKeys.products(params), "related"],
    queryFn: async () =>
      (await api.get(isAdminPreview ? "/admin/products" : "/products", { params })).data,
    enabled: Boolean(product),
  });

  const products = unwrapList<ProductData>(query.data)
    .filter((item) => item.id !== product?.id)
    .slice(0, safeLimit);
  const loading = productLoading || query.isPending;

  return (
    <section className={`space-y-5 max-sm:mt-2 max-sm:min-w-0 max-sm:space-y-4 ${blockClass}`.trim()}>
      {title ? <h2 className="text-2xl font-black tracking-tight text-tenant-foreground max-sm:break-words">{title}</h2> : null}

      {loading ? (
        <div className={`grid gap-4 sm:gap-6 max-sm:gap-3 ${gridColumns[safeColumns]}`}>
          {Array.from({ length: Math.min(safeLimit, 8) }).map((_, index) => (
            <div key={index} className="overflow-hidden rounded-3xl border border-tenant-foreground/10 bg-tenant-surface shadow-sm">
              <div className="aspect-square w-full animate-pulse bg-tenant-background" />
              <div className="space-y-2 p-4">
                <div className="h-3 w-2/3 animate-pulse rounded-full bg-tenant-background" />
                <div className="h-4 w-1/2 animate-pulse rounded-full bg-tenant-background" />
              </div>
            </div>
          ))}
        </div>
      ) : products.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-tenant-foreground/10 bg-tenant-surface/70 py-10 sf-muted max-sm:break-words max-sm:text-base">
          <ShoppingBag className="h-7 w-7" />
          <p className="text-sm max-sm:text-base">Chưa có sản phẩm liên quan.</p>
        </div>
      ) : (
        <div className={`grid gap-4 sm:gap-6 max-sm:gap-3 ${gridColumns[safeColumns]}`}>
          {products.map((item) => (
            <ProductCard key={item.id} product={item} showPrice={showPrice} />
          ))}
        </div>
      )}
    </section>
  );
}
