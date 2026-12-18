"use client";

import { useEffect, useId, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Loader2, Search, X } from "lucide-react";
import api from "@/lib/api";
import { unwrapList } from "@/lib/apiEnvelope";
import { queryKeys, useProductsQuery } from "@/lib/queries";
import type { ProductData } from "@/components/storefront/ProductCard";
import type { ProductSearchProps } from "@/page-builder/types";

const formatPrice = (value: number) =>
  new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(value);

const minPrice = (product: ProductData) => {
  if (product.variants && product.variants.length > 0) {
    return Math.min(...product.variants.map((variant) => Number(variant.price)));
  }

  return Number(product.base_price);
};

const useDebouncedValue = (value: string, delay: number) => {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);

    return () => clearTimeout(timer);
  }, [value, delay]);

  return debounced;
};
export default function ProductSearch({
  title = "Tìm kiếm sản phẩm",
  placeholder = "Nhập tên sản phẩm...",
  limit = 6,
}: ProductSearchProps) {
  const pathname = usePathname() ?? "";
  const isAdminPreview = pathname.startsWith("/admin");
  const searchId = useId();
  const [term, setTerm] = useState("");
  const debounced = useDebouncedValue(term.trim(), 300);
  const safeLimit = Math.min(Math.max(Number(limit) || 6, 1), 24);
  const hasQuery = debounced.length > 0;

  const storefrontQuery = useProductsQuery(
    { per_page: safeLimit, search: debounced },
    !isAdminPreview && hasQuery,
  );

  const adminQuery = useQuery({
    queryKey: queryKeys.adminProducts({ per_page: safeLimit, search: debounced }),
    queryFn: async () =>
      (await api.get("/admin/products", { params: { per_page: safeLimit, search: debounced } })).data,
    enabled: isAdminPreview && hasQuery,
  });

  const query = isAdminPreview ? adminQuery : storefrontQuery;
  const products = useMemo<ProductData[]>(
    () => unwrapList<ProductData>(query.data).slice(0, safeLimit),
    [query.data, safeLimit],
  );

  const status = !hasQuery
    ? "Nhập từ khóa để tìm sản phẩm."
    : query.isPending
      ? "Đang tìm sản phẩm..."
      : query.isError
        ? "Không tìm được sản phẩm. Vui lòng thử lại."
        : products.length === 0
          ? "Không có sản phẩm phù hợp."
          : `${products.length} sản phẩm phù hợp.`;
  return (
    <section className="rounded-3xl border border-tenant-foreground/10 bg-tenant-surface p-5 shadow-sm shadow-tenant-foreground/[0.02] sm:p-6">
      {title ? (
        <h2 className="text-2xl font-black tracking-tight text-tenant-foreground">{title}</h2>
      ) : null}

      <div role="search" className="mt-4">
        <label htmlFor={searchId} className="sr-only">
          {placeholder}
        </label>
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 sf-muted" />
          <input
            id={searchId}
            type="search"
            value={term}
            placeholder={placeholder}
            onChange={(event) => setTerm(event.target.value)}
            className="w-full rounded-xl border border-tenant-foreground/10 bg-tenant-background/60 py-2.5 pl-9 pr-9 text-sm text-tenant-foreground shadow-sm outline-none transition focus:border-tenant-primary/40 focus:bg-tenant-surface focus-visible:ring-2 focus-visible:ring-tenant-primary/30"
          />
          {term ? (
            <button
              type="button"
              onClick={() => setTerm("")}
              aria-label="Xóa từ khóa"
              className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-tenant-foreground/70 transition hover:bg-tenant-background hover:text-tenant-foreground"
            >
              <X className="h-4 w-4" />
            </button>
          ) : null}
        </div>
        <p role="status" aria-live="polite" className="mt-3 text-xs sf-muted">
          {query.isPending && hasQuery ? (
            <Loader2 className="mr-1 inline h-3.5 w-3.5 animate-spin" />
          ) : null}
          {status}
        </p>

        {hasQuery && products.length > 0 ? (
          <ul className="mt-3 divide-y divide-tenant-foreground/10">
            {products.map((product) => (
              <li key={product.id}>
                <Link
                  href={`/products/${product.slug || product.id}`}
                  className="flex items-center justify-between gap-3 rounded-lg px-2 py-2.5 transition hover:bg-tenant-background focus:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary"
                >
                  <span className="line-clamp-1 text-sm font-semibold text-tenant-foreground">
                    {product.name}
                  </span>
                  <span className="shrink-0 text-sm font-bold text-tenant-foreground">
                    {formatPrice(minPrice(product))}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </section>
  );
}