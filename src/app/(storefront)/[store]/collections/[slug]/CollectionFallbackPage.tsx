"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ChevronRight, ShoppingBag } from "lucide-react";
import { unwrapList, unwrapMeta } from "@/lib/apiEnvelope";
import { useCategoriesQuery, useProductsQuery } from "@/lib/queries";
import ProductCard, { ProductData } from "@/components/storefront/ProductCard";
import StorefrontPageChrome from "@/components/storefront/StorefrontPageChrome";
import StorefrontBanners from "@/components/storefront/StorefrontBanners";
import { useStorefrontTheme } from "@/components/storefront/StorefrontThemeProvider";

interface CategoryItem {
  id: number;
  name: string;
  slug: string;
}

type SortOption = { value: string; label: string };

const BASE_SORT_OPTIONS: SortOption[] = [
  { value: "latest", label: "Mới nhất" },
  { value: "price_asc", label: "Giá tăng dần" },
  { value: "price_desc", label: "Giá giảm dần" },
];

const SEARCH_SORT_OPTIONS: SortOption[] = [
  { value: "relevance", label: "Liên quan nhất" },
  { value: "price_asc", label: "Giá tăng dần" },
  { value: "price_desc", label: "Giá giảm dần" },
];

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
  const searchQuery = searchParams?.get("search")?.trim() ?? "";
  const hasSearch = searchQuery.length > 0;
  const rawSortParam = searchParams?.get("sort") ?? "";
  const allowedSorts = hasSearch
    ? ["relevance", "price_asc", "price_desc"]
    : ["latest", "price_asc", "price_desc"];
  const sort = allowedSorts.includes(rawSortParam)
    ? rawSortParam
    : hasSearch
      ? "relevance"
      : "latest";
  const rawPage = Number(searchParams?.get("page") ?? "1");
  const page = Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : 1;
  const preservedSort = sort === rawSortParam ? rawSortParam : "";
  const defaultSort = hasSearch ? "relevance" : "latest";

  const buildCollectionUrl = (
    basePath: string,
    updates: { search?: string | null; sort?: string | null; page?: number } = {},
  ) => {
    const params = new URLSearchParams();
    const nextSearch = updates.search === undefined ? searchQuery : updates.search;
    if (nextSearch?.trim()) params.set("search", nextSearch.trim());
    const nextSort = updates.sort === undefined ? preservedSort : updates.sort;
    if (nextSort) params.set("sort", nextSort);
    const nextPage = updates.page ?? 1;
    if (nextPage > 1) params.set("page", String(nextPage));
    const queryString = params.toString();
    return `${basePath}${queryString ? `?${queryString}` : ""}`;
  };

  const changeSort = (nextSort: string) => {
    router.push(
      buildCollectionUrl(pathname, { sort: nextSort === defaultSort ? null : nextSort }),
    );
  };

  const changePage = (nextPage: number) => {
    router.push(buildCollectionUrl(pathname, { page: nextPage }));
  };

  const categoryLink = (categorySlug: string) =>
    buildCollectionUrl(`/collections/${categorySlug}`, { page: 1 });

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
  const sortOptions = hasSearch ? SEARCH_SORT_OPTIONS : BASE_SORT_OPTIONS;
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
        <aside className="w-full shrink-0 lg:w-56">
          <div className="rounded-2xl border border-tenant-foreground/10 bg-tenant-surface p-4 shadow-sm shadow-tenant-foreground/[0.02]">
            <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider sf-muted">
              Danh mục
            </h2>
            <ul className="space-y-1">
              <li>
                <Link
                  href={categoryLink("all")}
                  className={`block rounded-lg px-3 py-2 text-sm transition-colors ${
                    slug === "all"
                      ? "bg-tenant-primary font-semibold text-tenant-primary-foreground"
                      : "text-tenant-foreground/70 hover:bg-tenant-background hover:text-tenant-foreground"
                  }`}
                >
                  Tất cả sản phẩm
                </Link>
              </li>
              {categories.map((category) => (
                <li key={category.id}>
                  <Link
                    href={categoryLink(category.slug)}
                    className={`block rounded-lg px-3 py-2 text-sm transition-colors ${
                      slug === category.slug
                        ? "bg-tenant-primary font-semibold text-tenant-primary-foreground"
                        : "text-tenant-foreground/70 hover:bg-tenant-background hover:text-tenant-foreground"
                    }`}
                  >
                    {category.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </aside>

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

          {loading ? (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 sm:gap-6 xl:grid-cols-4">
              {Array.from({ length: 8 }).map((_, index) => (
                <div
                  key={index}
                  className="overflow-hidden rounded-3xl border border-tenant-foreground/10 bg-tenant-surface shadow-sm"
                >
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
                  ? `Không tìm thấy sản phẩm cho “${searchQuery}”.`
                  : "Chưa có sản phẩm nào"}
              </p>
              <p className="max-w-full break-words text-xs">
                {hasSearch
                  ? "Hãy thử từ khóa khác hoặc chọn danh mục khác."
                  : "Hãy thử chọn một danh mục khác."}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 sm:gap-6 xl:grid-cols-4">
              {products.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          )}

          {lastPage > 1 ? (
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
    </StorefrontPageChrome>
  );
}
