"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, ShoppingBag } from "lucide-react";
import api from "@/lib/api";
import { unwrapList } from "@/lib/apiEnvelope";
import { queryKeys } from "@/lib/queries";
import ProductCard, { ProductData } from "@/components/storefront/ProductCard";
import type { ProductGridProps } from "@/page-builder/types";

export default function ProductGrid({ title, source = "latest", categorySlug, limit = 8 }: ProductGridProps) {
  // The editor runs on the root host where only /api/admin/* exists; the public
  // storefront endpoints are served on tenant hosts only.
  const isAdminPreview = (usePathname() ?? "").startsWith("/admin");

  // shortcut: "featured" uses the latest catalog because the API has no featured flag.
  const safeLimit = Math.min(Math.max(Number(limit) || 8, 1), 24);
  const categoryFilter = source === "category" ? categorySlug || undefined : undefined;
  const params = isAdminPreview
    ? { per_page: safeLimit, is_active: 1, category_slug: categoryFilter }
    : { per_page: safeLimit, sort: "latest", category_slug: categoryFilter };

  const query = useQuery({
    queryKey: isAdminPreview ? queryKeys.adminProducts(params) : queryKeys.products(params),
    queryFn: async () =>
      (await api.get(isAdminPreview ? "/admin/products" : "/products", { params })).data,
  });

  // Cả hai endpoint đều trả {data: [...]} nay; chỉ khác nguồn.
  const products: ProductData[] = unwrapList<ProductData>(query.data).slice(0, safeLimit);
  const loading = query.isPending;

  return (
    <section className="space-y-5 max-sm:space-y-4">
      <div className="flex items-end justify-between gap-4 max-sm:items-center max-sm:gap-3">
        {title ? (
          <h2 className="min-w-0 break-words text-2xl font-black tracking-tight text-tenant-foreground">{title}</h2>
        ) : (
          <span />
        )}
        <Link
          href="/collections/all"
          className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-tenant-foreground underline-offset-4 transition-colors hover:underline max-sm:min-h-11 max-sm:px-1"
        >
          Xem tất cả
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

      {loading ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 sm:gap-6 lg:grid-cols-4 max-sm:gap-3">
          {Array.from({ length: Math.min(Math.max(Number(limit) || 8, 1), 8) }).map((_, index) => (
            <div
              key={index}
              className="overflow-hidden rounded-3xl border border-tenant-foreground/10 bg-tenant-surface shadow-sm"
            >
              <div className="aspect-square w-full animate-pulse bg-tenant-background" />
              <div className="space-y-2 p-4 max-sm:p-3">
                <div className="h-3 w-2/3 animate-pulse rounded-full bg-tenant-background" />
                <div className="h-4 w-1/2 animate-pulse rounded-full bg-tenant-background" />
              </div>
            </div>
          ))}
        </div>
      ) : products.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-tenant-foreground/10 bg-tenant-surface/70 px-4 py-12 text-center sf-muted">
          <ShoppingBag className="h-8 w-8" />
          <p className="text-sm">Chưa có sản phẩm để hiển thị.</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 sm:gap-6 lg:grid-cols-4 max-sm:gap-3">
          {products.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </section>
  );
}
