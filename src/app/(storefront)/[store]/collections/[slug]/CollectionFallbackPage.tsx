"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { unwrapList, unwrapMeta } from "@/lib/apiEnvelope";
import { useCategoriesQuery, useProductsQuery } from "@/features/catalog/queries";
import type { ProductData } from "@/components/storefront/ProductCard";
import StorefrontPageChrome from "@/components/storefront/StorefrontPageChrome";
import StorefrontBanners from "@/components/storefront/StorefrontBanners";
import { useStorefrontTheme } from "@/components/storefront/StorefrontThemeProvider";
import CollectionResults from "@/features/storefront/collections/CollectionResults";
import CollectionSidebar from "@/features/storefront/collections/CollectionSidebar";
import {
  buildCollectionUrl,
  resolveCollectionQuery,
} from "@/features/storefront/collections/collection-query";

interface CategoryItem {
  id: number;
  name: string;
  slug: string;
}

export default function CollectionFallbackPage({
  store,
  slug,
}: {
  store: string;
  slug: string;
}) {
  const router = useRouter();
  const pathname = usePathname() ?? "";
  const searchParams = useSearchParams();
  const { searchQuery, hasSearch, sort, page, preservedSort, defaultSort, sortOptions } =
    resolveCollectionQuery(searchParams);

  const changeSort = (nextSort: string) => {
    router.push(
      buildCollectionUrl(
        pathname,
        { sort: nextSort === defaultSort ? null : nextSort },
        { searchQuery, preservedSort },
      ),
    );
  };

  const changePage = (nextPage: number) => {
    router.push(buildCollectionUrl(pathname, { page: nextPage }, { searchQuery, preservedSort }));
  };

  const categoryLink = (categorySlug: string) =>
    buildCollectionUrl(
      `/collections/${categorySlug}`,
      { page: 1 },
      { searchQuery, preservedSort },
    );

  const categoriesQuery = useCategoriesQuery({ per_page: 100 });
  const categories: CategoryItem[] = unwrapList<CategoryItem>(categoriesQuery.data);

  const productParams = {
    category_slug: slug === "all" ? undefined : slug,
    sort,
    page,
    per_page: 24,
    ...(hasSearch ? { search: searchQuery } : {}),
  };
  const productsQuery = useProductsQuery(productParams);
  const products: ProductData[] = unwrapList<ProductData>(productsQuery.data);
  const meta = unwrapMeta(productsQuery.data);
  const total = typeof meta.total === "number" ? meta.total : products.length;
  const lastPage =
    typeof meta.last_page === "number" && meta.last_page > 1 ? meta.last_page : 1;
  const loading = productsQuery.isPending;
  const errored = Boolean(productsQuery.isError);

  const currentCategory = categories.find((category) => category.slug === slug);
  const title = hasSearch
    ? "Kết quả tìm kiếm"
    : slug === "all"
      ? "Tất cả sản phẩm"
      : currentCategory?.name || slug;
  const countText = loading
    ? "Đang tải sản phẩm..."
    : hasSearch
      ? `${total} kết quả tìm kiếm cho “${searchQuery}”`
      : `${total} sản phẩm`;
  const { banners } = useStorefrontTheme();

  const categoryBanners = banners.filter(
    (banner) => banner.placement === "category" && (!banner.categorySlug || banner.categorySlug === slug),
  );

  return (
    <StorefrontPageChrome tenantName={store}>
      <nav aria-label="Breadcrumb" className="mb-6 flex items-center gap-1.5 text-xs sf-muted">
        <Link
          href="/"
          className="transition-colors hover:text-tenant-foreground hover:underline underline-offset-2"
        >
          Trang chủ
        </Link>
        <ChevronRight className="h-3.5 w-3.5 sf-muted" />
        <span className="font-medium capitalize text-tenant-foreground">{title}</span>
      </nav>

      <div className="mb-8">
        <h1 className="break-words text-2xl font-black capitalize tracking-tight text-tenant-foreground sm:text-3xl">
          {title}
        </h1>
        <p className="mt-1 break-words text-sm sf-muted">{countText}</p>
      </div>

      <div className="flex flex-col gap-8 lg:flex-row">
        <CollectionSidebar categories={categories} slug={slug} categoryLink={categoryLink} />

        <div className="min-w-0 flex-1">
          <StorefrontBanners
            placement="category"
            banners={categoryBanners}
            shop={store}
            categorySlug={slug}
          />
          <div className="mb-5 flex justify-end">
            <label className="flex items-center gap-2 text-sm sf-muted">
              <span className="hidden sm:inline">Sắp xếp</span>
              <select
                value={sort}
                onChange={(event) => changeSort(event.target.value)}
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

          <CollectionResults
            loading={loading}
            errored={errored}
            products={products}
            hasSearch={hasSearch}
            searchQuery={searchQuery}
            page={page}
            lastPage={lastPage}
            onRetry={() => {
              void productsQuery.refetch?.();
            }}
            onPageChange={changePage}
          />
        </div>
      </div>
    </StorefrontPageChrome>
  );
}
