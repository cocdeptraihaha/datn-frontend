"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ChevronRight, ShoppingBag } from "lucide-react";
import api from "@/lib/api";
import ProductCard, { ProductData } from "@/components/storefront/ProductCard";
import StorefrontPageChrome from "@/components/storefront/StorefrontPageChrome";

interface CategoryItem {
  id: number;
  name: string;
  slug: string;
}

export default function CollectionPage() {
  const params = useParams<{ store?: string | string[]; slug?: string | string[] }>();
  const storeParam = params?.store;
  const store = Array.isArray(storeParam) ? storeParam[0] : storeParam || "Cửa hàng";
  const slugParam = params?.slug;
  const slug = (Array.isArray(slugParam) ? slugParam[0] : slugParam) || "all";

  const [products, setProducts] = useState<ProductData[]>([]);
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [sort, setSort] = useState("latest");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const res = await api.get("/categories", { params: { per_page: 100 } });
        const list = res.data?.data ?? res.data;
        setCategories(Array.isArray(list) ? list : []);
      } catch (error) {
        console.error("Failed to load categories", error);
      }
    };
    load();
  }, []);

  useEffect(() => {
    let active = true;

    const load = async () => {
      setLoading(true);
      try {
        const res = await api.get("/products", {
          params: {
            category_slug: slug === "all" ? undefined : slug,
            sort,
            per_page: 24,
          },
        });
        const list = res.data?.products?.data ?? res.data?.products ?? [];
        if (active) setProducts(Array.isArray(list) ? list : []);
      } catch (error) {
        console.error("Failed to load products", error);
        if (active) setProducts([]);
      } finally {
        if (active) setLoading(false);
      }
    };

    load();

    return () => {
      active = false;
    };
  }, [slug, sort]);

  const currentCategory = categories.find((category) => category.slug === slug);
  const title = slug === "all" ? "Tất cả sản phẩm" : currentCategory?.name || slug;

  const categoryLink = (categorySlug: string) => `/collections/${categorySlug}`;

  return (
    <StorefrontPageChrome tenantName={store}>
      <nav aria-label="Breadcrumb" className="mb-6 flex items-center gap-1.5 text-xs text-slate-500">
        <Link href="/" className="transition-colors hover:text-tenant-primary">
          Trang chủ
        </Link>
        <ChevronRight className="h-3.5 w-3.5 text-slate-300" />
        <span className="font-medium text-slate-700 capitalize">{title}</span>
      </nav>

      <div className="mb-8">
        <h1 className="text-2xl font-black capitalize tracking-tight text-slate-900 sm:text-3xl">
          {title}
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          {loading ? "Đang tải sản phẩm..." : `${products.length} sản phẩm`}
        </p>
      </div>

      <div className="flex flex-col gap-8 lg:flex-row">
        <aside className="w-full shrink-0 lg:w-56">
          <div className="rounded-2xl border border-slate-200/70 bg-white p-4 shadow-sm shadow-slate-900/[0.02]">
            <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
              Danh mục
            </h2>
            <ul className="space-y-1">
              <li>
                <Link
                  href={categoryLink("all")}
                  className={`block rounded-lg px-3 py-2 text-sm transition-colors ${
                    slug === "all"
                      ? "bg-tenant-primary/10 font-semibold text-tenant-primary"
                      : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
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
                        ? "bg-tenant-primary/10 font-semibold text-tenant-primary"
                        : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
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
          <div className="mb-5 flex justify-end">
            <label className="flex items-center gap-2 text-sm text-slate-500">
              <span className="hidden sm:inline">Sắp xếp</span>
              <select
                value={sort}
                onChange={(event) => setSort(event.target.value)}
                className="cursor-pointer rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 shadow-sm transition-colors hover:border-slate-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary"
              >
                <option value="latest">Mới nhất</option>
                <option value="price_asc">Giá tăng dần</option>
                <option value="price_desc">Giá giảm dần</option>
              </select>
            </label>
          </div>

          {loading ? (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 sm:gap-6 xl:grid-cols-4">
              {Array.from({ length: 8 }).map((_, index) => (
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
            <div className="flex flex-col items-center gap-2 rounded-3xl border border-dashed border-slate-200 bg-white/70 py-20 text-center text-slate-400">
              <ShoppingBag className="h-10 w-10" />
              <p className="text-sm font-medium text-slate-600">Chưa có sản phẩm nào</p>
              <p className="text-xs">Hãy thử chọn một danh mục khác.</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 sm:gap-6 xl:grid-cols-4">
              {products.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          )}
        </div>
      </div>
    </StorefrontPageChrome>
  );
}
