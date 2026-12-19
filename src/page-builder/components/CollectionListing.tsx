"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { ShoppingBag } from "lucide-react";
import api from "@/lib/api";
import { unwrapList, unwrapMeta } from "@/lib/apiEnvelope";
import { queryKeys } from "@/lib/query-keys";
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

const searchSortOptions = [
  { value: "relevance", label: "Liên quan nhất" },
  { value: "price_asc", label: "Giá tăng dần" },
  { value: "price_desc", label: "Giá giảm dần" },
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
  const searchParams = useSearchParams();
  const context = useCollectionLayoutContext();
  const isAdminPreview = context.isAdminPreview || pathname.startsWith("/admin");
  const safeLimit = Math.min(Math.max(Number(limit) || 24, 1), 48);
  const safeColumns = Math.min(Math.max(Math.round(Number(columns) || 4), 1), 4);
  const [localCollection, setLocalCollection] = useState<{ base: string; slug: string } | null>(null);
  const activeSlug =
    localCollection && localCollection.base === context.collectionSlug
      ? localCollection.slug
      : context.collectionSlug;
  const [localSort, setLocalSort] = useState<string>(initialSort);
  const [localPage, setLocalPage] = useState(1);

  const storefrontSearch = isAdminPreview
    ? ""
    : (searchParams?.get("search")?.trim() ?? "");
  const hasSearch = !isAdminPreview && storefrontSearch.length > 0;
  const storefrontRawSort = isAdminPreview ? "" : (searchParams?.get("sort") ?? "");
  const baseSort = initialSort || "latest";
  const allowedStorefrontSorts = hasSearch
    ? ["relevance", "price_asc", "price_desc"]
    : ["latest", "price_asc", "price_desc", "name", baseSort];
  const storefrontSort = allowedStorefrontSorts.includes(storefrontRawSort)
    ? storefrontRawSort
    : hasSearch
      ? "relevance"
      : baseSort;
  const rawStorefrontPage = Number(
    isAdminPreview ? "1" : (searchParams?.get("page") ?? "1"),
  );
  const storefrontPage =
    Number.isFinite(rawStorefrontPage) && rawStorefrontPage >= 1
      ? Math.floor(rawStorefrontPage)
      : 1;
  const sort = isAdminPreview ? localSort : storefrontSort;
  const page = isAdminPreview ? localPage : storefrontPage;
  const preservedSort =
    !isAdminPreview && storefrontSort === storefrontRawSort ? storefrontRawSort : "";

  const buildStorefrontUrl = (
    basePath: string,
    updates: { search?: string | null; sort?: string | null; page?: number } = {},
  ) => {
    const params = new URLSearchParams();
    const nextSearch = updates.search === undefined ? storefrontSearch : updates.search;
    if (nextSearch?.trim()) params.set("search", nextSearch.trim());
    const nextSort = updates.sort === undefined ? preservedSort : updates.sort;
    if (nextSort) params.set("sort", nextSort);
    const nextPage = updates.page ?? 1;
    if (nextPage > 1) params.set("page", String(nextPage));
    const queryString = params.toString();
    return `${basePath}${queryString ? `?${queryString}` : ""}`;
  };

  const selectSort = (nextSort: string) => {
    if (isAdminPreview) {
      setLocalSort(nextSort);
      setLocalPage(1);
      return;
    }

    const defaultSort = hasSearch ? "relevance" : baseSort;
    router.push(
      buildStorefrontUrl(pathname, { sort: nextSort === defaultSort ? null : nextSort }),
    );
  };

  const changePage = (nextPage: number) => {
    if (isAdminPreview) {
      setLocalPage(nextPage);
      return;
    }

    router.push(buildStorefrontUrl(pathname, { page: nextPage }));
  };

  const categoryParams = { per_page: 100 };
  const categoriesQuery = useQuery({
    queryKey: isAdminPreview ? queryKeys.adminCategories(categoryParams) : queryKeys.categories(categoryParams),
    queryFn: async () =>
      (await api.get(isAdminPreview ? "/admin/categories" : "/categories", { params: categoryParams })).data,
  });
  const categories = unwrapList<CategoryItem>(categoriesQuery.data);

  const adminParams = {
    per_page: safeLimit,
    page: localPage,
    is_active: 1,
    sort: localSort,
    category_slug: activeSlug === "all" ? undefined : activeSlug,
  };
  const storefrontParams = {
    per_page: safeLimit,
    page: storefrontPage,
    sort: storefrontSort,
    category_slug: activeSlug === "all" ? undefined : activeSlug,
    ...(storefrontSearch ? { search: storefrontSearch } : {}),
  };
  const productParams = isAdminPreview ? adminParams : storefrontParams;

  const productsQuery = useQuery({
    queryKey: isAdminPreview
      ? queryKeys.adminProducts(productParams)
      : queryKeys.products(productParams),
    queryFn: async () =>
      (await api.get(isAdminPreview ? "/admin/products" : "/products", { params: productParams })).data,
  });
  const products = unwrapList<ProductData>(productsQuery.data).slice(0, safeLimit);
  const meta = unwrapMeta(productsQuery.data);
  const total = typeof meta.total === "number" ? meta.total : products.length;
  const lastPage =
    typeof meta.last_page === "number" && meta.last_page > 1 ? meta.last_page : 1;
  const loading = productsQuery.isPending;
  const errored = Boolean(productsQuery.isError);
  const currentCategory = categories.find((category) => category.slug === activeSlug);
  const baseHeading =
    title?.trim() ||
    (activeSlug === "all" ? "Tất cả sản phẩm" : currentCategory?.name || activeSlug);
  const heading = hasSearch ? "Kết quả tìm kiếm" : baseHeading;
  const countText = loading
    ? "Đang tải sản phẩm..."
    : hasSearch
      ? `${total} kết quả tìm kiếm cho “${storefrontSearch}”`
      : `${total} sản phẩm`;
  const visibleSortOptions = hasSearch ? searchSortOptions : sortOptions;

  const selectCategory = (nextSlug: string) => {
    if (isAdminPreview) {
      setLocalCollection({ base: context.collectionSlug, slug: nextSlug });
      setLocalPage(1);
      return;
    }

    router.push(buildStorefrontUrl(`/collections/${nextSlug}`, { page: 1 }));
  };

  const categoryLink = (slug: string) =>
    isAdminPreview
      ? `/collections/${slug}`
      : buildStorefrontUrl(`/collections/${slug}`, { page: 1 });

  return (
    <section className="space-y-6">
      <div>
        <h1 className="break-words text-2xl font-black capitalize tracking-tight text-tenant-foreground sm:text-3xl">
          {heading}
        </h1>
        <p className="mt-1 break-words text-sm sf-muted">{countText}</p>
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
                  onChange={(event) => selectSort(event.target.value)}
                  className="cursor-pointer rounded-xl border border-tenant-foreground/10 bg-tenant-surface px-3 py-2 text-sm font-medium text-tenant-foreground shadow-sm transition-colors hover:border-tenant-foreground/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary"
                >
                  {visibleSortOptions.map((option) => (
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
          ) : errored ? (
            <div
              role="alert"
              className="flex flex-col items-center gap-3 rounded-3xl border border-dashed border-tenant-foreground/10 bg-tenant-surface/70 px-4 py-20 text-center sf-muted"
            >
              <p className="max-w-full break-words text-sm font-medium sf-muted">
                Không thể tải sản phẩm. Vui lòng thử lại.
              </p>
              <button
                type="button"
                onClick={() => {
                  void productsQuery.refetch?.();
                }}
                className="inline-flex min-h-11 items-center justify-center rounded-full bg-tenant-primary px-4 text-sm font-semibold text-tenant-primary-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary focus-visible:ring-offset-2 focus-visible:ring-offset-tenant-surface"
              >
                Thử lại
              </button>
            </div>
          ) : products.length === 0 ? (
            <div className="flex flex-col items-center gap-2 rounded-3xl border border-dashed border-tenant-foreground/10 bg-tenant-surface/70 px-4 py-20 text-center sf-muted">
              <ShoppingBag className="h-10 w-10" />
              <p className="max-w-full break-words text-sm font-medium sf-muted">
                {hasSearch
                  ? `Không tìm thấy sản phẩm cho “${storefrontSearch}”.`
                  : emptyMessage}
              </p>
              <p className="max-w-full break-words text-xs">
                {hasSearch
                  ? "Hãy thử từ khóa khác hoặc chọn danh mục khác."
                  : "Hãy thử chọn một danh mục khác."}
              </p>
            </div>
          ) : (
            <div className={`grid gap-4 sm:gap-6 ${gridColumns[safeColumns]}`}>
              {products.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          )}

          {(showPagination || hasSearch) && lastPage > 1 ? (
            <div className="mt-8 flex items-center justify-center gap-3 text-sm">
              <button
                type="button"
                onClick={() => changePage(Math.max(1, page - 1))}
                disabled={page <= 1 || loading}
                className="inline-flex min-h-11 items-center justify-center rounded-lg border border-tenant-foreground/10 bg-tenant-surface px-3 py-1.5 text-xs font-medium text-tenant-foreground disabled:opacity-40 focus:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary"
              >
                Trang trước
              </button>
              <span className="text-xs sf-muted">
                Trang {page} / {lastPage}
              </span>
              <button
                type="button"
                onClick={() => changePage(Math.min(lastPage, page + 1))}
                disabled={page >= lastPage || loading}
                className="inline-flex min-h-11 items-center justify-center rounded-lg border border-tenant-foreground/10 bg-tenant-surface px-3 py-1.5 text-xs font-medium text-tenant-foreground disabled:opacity-40 focus:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary"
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
