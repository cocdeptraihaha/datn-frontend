"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowRight, ShoppingBag } from "lucide-react";
import api from "@/lib/api";
import ProductCard, { ProductData } from "@/components/storefront/ProductCard";
import type { ProductGridProps } from "@/page-builder/types";

export default function ProductGrid({ title, source = "latest", categorySlug, limit = 8 }: ProductGridProps) {
  const [products, setProducts] = useState<ProductData[]>([]);
  const [loading, setLoading] = useState(true);
  // The editor runs on the root host where only /api/admin/* exists; the public
  // storefront endpoints are served on tenant hosts only.
  const isAdminPreview = (usePathname() ?? "").startsWith("/admin");

  useEffect(() => {
    let active = true;
    // shortcut: "featured" uses the latest catalog because the API has no featured flag.
    const safeLimit = Math.min(Math.max(Number(limit) || 8, 1), 24);
    const categoryFilter = source === "category" ? categorySlug || undefined : undefined;

    const load = async () => {
      setLoading(true);
      try {
        const res = isAdminPreview
          ? await api.get("/admin/products", {
              params: {
                per_page: safeLimit,
                is_active: 1,
                category_slug: categoryFilter,
              },
            })
          : await api.get("/products", {
              params: {
                per_page: safeLimit,
                sort: "latest",
                category_slug: categoryFilter,
              },
            });
        const rows = isAdminPreview
          ? res.data?.data ?? []
          : res.data?.products?.data ?? res.data?.products ?? [];
        if (active) setProducts(Array.isArray(rows) ? rows.slice(0, safeLimit) : []);
      } catch {
        if (active) setProducts([]);
      } finally {
        if (active) setLoading(false);
      }
    };

    load();

    return () => {
      active = false;
    };
  }, [source, categorySlug, limit, isAdminPreview]);

  return (
    <section className="space-y-5">
      <div className="flex items-end justify-between gap-4">
        {title ? (
          <h2 className="text-2xl font-black tracking-tight text-slate-900">{title}</h2>
        ) : (
          <span />
        )}
        <Link
          href="/collections/all"
          className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-slate-500 transition-colors hover:text-tenant-primary"
        >
          Xem tất cả
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

      {loading ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 sm:gap-6 lg:grid-cols-4">
          {Array.from({ length: Math.min(Math.max(Number(limit) || 8, 1), 8) }).map((_, index) => (
            <div
              key={index}
              className="overflow-hidden rounded-3xl border border-slate-200/70 bg-white shadow-sm"
            >
              <div className="aspect-square w-full animate-pulse bg-slate-100" />
              <div className="space-y-2 p-4">
                <div className="h-3 w-2/3 animate-pulse rounded-full bg-slate-100" />
                <div className="h-4 w-1/2 animate-pulse rounded-full bg-slate-100" />
              </div>
            </div>
          ))}
        </div>
      ) : products.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-slate-200 bg-white/70 py-12 text-slate-400">
          <ShoppingBag className="h-8 w-8" />
          <p className="text-sm">Chưa có sản phẩm để hiển thị.</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 sm:gap-6 lg:grid-cols-4">
          {products.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </section>
  );
}
