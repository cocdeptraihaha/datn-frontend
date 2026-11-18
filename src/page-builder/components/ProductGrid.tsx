"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { Loader2, ShoppingBag } from "lucide-react";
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
    <section className="space-y-4">
      {title ? (
        <h2 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-white">{title}</h2>
      ) : null}

      {loading ? (
        <div className="flex items-center gap-2 py-8 text-sm text-gray-500 dark:text-gray-400">
          <Loader2 className="h-4 w-4 animate-spin" />
          Đang tải sản phẩm...
        </div>
      ) : products.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-gray-200 bg-white py-12 text-gray-400 dark:border-gray-800 dark:bg-gray-900">
          <ShoppingBag className="h-8 w-8" />
          <p className="text-sm">Chưa có sản phẩm để hiển thị.</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {products.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </section>
  );
}
