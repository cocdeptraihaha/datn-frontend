"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { ShoppingBag } from "lucide-react";
import api from "@/lib/api";
import { unwrapList, unwrapMeta } from "@/lib/apiEnvelope";
import { queryKeys } from "@/lib/queries";
import ProductCard, { type ProductData } from "@/components/storefront/ProductCard";
import { useCollectionLayoutContext } from "@/page-builder/product/collection-context";
import type { CollectionListingProps } from "@/page-builder/types";

type CategoryItem = { id: number; name: string; slug: string };

const sortOptions = [
  { value: "latest", label: "Mới nhất" },
  { value: "price_asc", label: "Giá tăng dần" },
  { value: "price_desc", label: "Giá giảm dần" },
  { value: "name", label: "Tên A-Z" },
] as const;

const gridColumns: Record<number, string> = {
  1: "grid-cols-1",
  2: "grid-cols-1 sm:grid-cols-2",
  3: "grid-cols-2 sm:grid-cols-3",
  4: "grid-cols-2 sm:grid-cols-3 xl:grid-cols-4",
};

export default function CollectionListing({
  title,
  emptyMessage = "Chưa có sản phẩm nào",
  limit = 24,
  columns = 4,
  sort: initialSort = "latest",
  showFilters = true,
  showSort = true,
  showPagination = false,
}: CollectionListingProps) {
  const pathname = usePathname() ?? "";
  const router = useRouter();
  const context = useCollectionLayoutContext();
  const isAdminPreview = context.isAdminPreview || pathname.startsWith("/admin");
  const safeLimit = Math.min(Math.max(Number(limit) || 24, 1), 48);
  const safeColumns = Math.min(Math.max(Math.round(Number(columns) || 4), 1), 4);
  const [localCollection, setLocalCollection] = useState<{ base: string; slug: string } | null>(null);
  const activeSlug =
    localCollection && localCollection.base === context.collectionSlug
      ? localCollection.slug
      : context.collectionSlug;
  const [sort, setSort] = useState<string>(initialSort);
  const [page, setPage] = useState(1);

  const categoryParams = { per_page: 100 };
  const categoriesQuery = useQuery({
    queryKey: isAdminPreview ? queryKeys.adminCategories(categoryParams) : queryKeys.categories(categoryParams),
    queryFn: async () =>
      (await api.get(isAdminPreview ? "/admin/categories" : "/categories", { params: categoryParams })).data,
  });
  const categories = unwrapList<CategoryItem>(categoriesQuery.data);

  const productParams = isAdminPreview
    ? {
        per_page: safeLimit,
        page,
        is_active: 1,
        sort,
        category_slug: activeSlug === "all" ? undefined : activeSlug,
      }
    : {
        per_page: safeLimit,
        page,
        sort,
        category_slug: activeSlug === "all" ? undefined : activeSlug,
      };

  const productsQuery = useQuery({
    queryKey: isAdminPreview
      ? queryKeys.adminProducts(productParams)
      : queryKeys.products(productParams),
    queryFn: async () =>
      (await api.get(isAdminPreview ? "/admin/products" : "/products", { params: productParams })).data,
  });
  const products = unwrapList<ProductData>(productsQuery.data).slice(0, safeLimit);
  const meta = unwrapMeta(productsQuery.data);
  const lastPage =
    typeof meta.last_page === "number" && meta.last_page > 1 ? meta.last_page : 1;
  const loading = productsQuery.isPending;
  const currentCategory = categories.find((category) => category.slug === activeSlug);
  const heading =
    title?.trim() ||
    (activeSlug === "all" ? "Tất cả sản phẩm" : currentCategory?.name || activeSlug);

  const selectCategory = (nextSlug: string) => {
    setPage(1);
    if (isAdminPreview) {
      setLocalCollection({ base: context.collectionSlug, slug: nextSlug });
      return;
    }
    router.push(`/collections/${nextSlug}`);
  };

  const categoryLink = (slug: string) => `/collections/${slug}`;

  return (
    <section className="space-y-6">
      <div>
        <h1 className="text-2xl font-black capitalize tracking-tight text-tenant-foreground sm:text-3xl">
          {heading}
        </h1>
        <p className="mt-1 text-sm sf-muted">
          {loading ? "Đang tải sản phẩm..." : `${products.length} sản phẩm`}
        </p>
      </div>

      <div className="flex flex-col gap-8 lg:flex-row">
        {showFilters ? (
          <aside className="w-full shrink-0 lg:w-56">
            <div className="rounded-2xl border border-tenant-foreground/10 bg-tenant-surface p-4 shadow-sm shadow-tenant-foreground/[0.02]">
              <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider sf-muted">Danh mục</h2>
              <ul className="space-y-1">
                <li>
                  {isAdminPreview ? (
                    <button
                      type="button"
                      onClick={() => selectCategory("all")}
                      className={`block w-full rounded-lg px-3 py-2 text-left text-sm transition-colors ${
                        activeSlug === "all"
                          ? "bg-tenant-primary font-semibold text-tenant-primary-foreground"
                          : "text-tenant-foreground/70 hover:bg-tenant-background hover:text-tenant-foreground"
                      }`}
                    >
                      Tất cả sản phẩm
                    </button>
                  ) : (
                    <Link
                      href={categoryLink("all")}
                      className={`block rounded-lg px-3 py-2 text-sm transition-colors ${
                        activeSlug === "all"
                          ? "bg-tenant-primary font-semibold text-tenant-primary-foreground"
                          : "text-tenant-foreground/70 hover:bg-tenant-background hover:text-tenant-foreground"
                      }`}
                    >
                      Tất cả sản phẩm
                    </Link>
                  )}
                </li>
                {categories.map((category) => (
                  <li key={category.id}>
                    {isAdminPreview ? (
                      <button
                        type="button"
                        onClick={() => selectCategory(category.slug)}
                        className={`block w-full rounded-lg px-3 py-2 text-left text-sm transition-colors ${
                          activeSlug === category.slug
                            ? "bg-tenant-primary font-semibold text-tenant-primary-foreground"
                            : "text-tenant-foreground/70 hover:bg-tenant-background hover:text-tenant-foreground"
                        }`}
                      >
                        {category.name}
                      </button>
                    ) : (
                      <Link
                        href={categoryLink(category.slug)}
                        className={`block rounded-lg px-3 py-2 text-sm transition-colors ${
                          activeSlug === category.slug
                            ? "bg-tenant-primary font-semibold text-tenant-primary-foreground"
                            : "text-tenant-foreground/70 hover:bg-tenant-background hover:text-tenant-foreground"
                        }`}
                      >
                        {category.name}
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          </aside>
        ) : null}

        <div className="min-w-0 flex-1">
          {showSort ? (
            <div className="mb-5 flex justify-end">
              <label className="flex items-center gap-2 text-sm sf-muted">
                <span className="hidden sm:inline">Sắp xếp</span>
                <select
                  value={sort}
                  onChange={(event) => {
                    setSort(event.target.value);
                    setPage(1);
                  }}
                  className="cursor-pointer rounded-xl border border-tenant-foreground/10 bg-tenant-surface px-3 py-2 text-sm font-medium text-tenant-foreground shadow-sm transition-colors hover:border-tenant-foreground/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary"
                >
                  {sortOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          ) : null}

          {loading ? (
            <div className={`grid gap-4 sm:gap-6 ${gridColumns[safeColumns]}`}>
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
            <div className="flex flex-col items-center gap-2 rounded-3xl border border-dashed border-tenant-foreground/10 bg-tenant-surface/70 py-20 text-center sf-muted">
              <ShoppingBag className="h-10 w-10" />
              <p className="text-sm font-medium sf-muted">{emptyMessage}</p>
              <p className="text-xs">Hãy thử chọn một danh mục khác.</p>
            </div>
          ) : (
            <div className={`grid gap-4 sm:gap-6 ${gridColumns[safeColumns]}`}>
              {products.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          )}

          {showPagination && lastPage > 1 ? (
            <div className="mt-8 flex items-center justify-center gap-3 text-sm">
              <button
                type="button"
                onClick={() => setPage((value) => Math.max(1, value - 1))}
                disabled={page <= 1 || loading}
                className="rounded-lg border border-tenant-foreground/10 bg-tenant-surface px-3 py-1.5 text-xs font-medium text-tenant-foreground disabled:opacity-40"
              >
                Trang trước
              </button>
              <span className="text-xs sf-muted">
                Trang {page} / {lastPage}
              </span>
              <button
                type="button"
                onClick={() => setPage((value) => Math.min(lastPage, value + 1))}
                disabled={page >= lastPage || loading}
                className="rounded-lg border border-tenant-foreground/10 bg-tenant-surface px-3 py-1.5 text-xs font-medium text-tenant-foreground disabled:opacity-40"
              >
                Trang sau
              </button>
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}
