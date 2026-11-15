"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Loader2, ShoppingBag } from "lucide-react";
import api from "@/lib/api";
import ProductCard, { ProductData } from "@/components/storefront/ProductCard";

interface CategoryItem {
  id: number;
  name: string;
  slug: string;
}

export default function CollectionPage() {
  const params = useParams<{ slug: string }>();
  const slug = Array.isArray(params?.slug) ? params.slug[0] : params?.slug || "all";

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
  const title =
    slug === "all" ? "Tất cả sản phẩm" : currentCategory?.name || slug;

  return (
    <div className="container mx-auto px-4 py-8">
      {/* Breadcrumb / Header */}
      <div className="mb-8 border-b border-gray-200 pb-4 dark:border-gray-800">
        <h1 className="text-3xl font-bold capitalize text-gray-900 dark:text-white">
          Danh mục: {title}
        </h1>
      </div>

      <div className="flex flex-col md:flex-row gap-8">
        {/* Sidebar Filter */}
        <aside className="w-full md:w-64 flex-shrink-0">
          <div className="space-y-6">
            <div>
              <h3 className="text-lg font-semibold mb-3 text-gray-900 dark:text-white">Danh mục</h3>
              <ul className="space-y-2">
                <li>
                  <Link
                    href="/collections/all"
                    className={`hover:text-tenant-primary dark:text-gray-300 ${
                      slug === "all" ? "text-tenant-primary font-medium" : "text-gray-600"
                    }`}
                  >
                    Tất cả sản phẩm
                  </Link>
                </li>
                {categories.map((category) => (
                  <li key={category.id}>
                    <Link
                      href={`/collections/${category.slug}`}
                      className={`hover:text-tenant-primary dark:text-gray-300 ${
                        slug === category.slug ? "text-tenant-primary font-medium" : "text-gray-600"
                      }`}
                    >
                      {category.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </aside>

        {/* Main Content */}
        <div className="flex-1">
          {/* Top Bar: Sort */}
          <div className="flex justify-between items-center mb-6">
            <p className="text-gray-600 dark:text-gray-400">
              Hiển thị {products.length} sản phẩm
            </p>
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              className="border border-gray-300 rounded-md px-3 py-1.5 bg-white text-gray-900 dark:bg-gray-800 dark:border-gray-700 dark:text-white focus:outline-none focus:ring-2 focus:ring-tenant-primary"
            >
              <option value="latest">Mới nhất</option>
              <option value="price_asc">Giá tăng dần</option>
              <option value="price_desc">Giá giảm dần</option>
            </select>
          </div>

          {/* Product Grid */}
          {loading ? (
            <div className="flex items-center justify-center py-24">
              <Loader2 className="h-6 w-6 text-tenant-primary animate-spin" />
            </div>
          ) : products.length === 0 ? (
            <div className="text-center py-16 bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-800">
              <ShoppingBag className="w-12 h-12 text-gray-300 dark:text-gray-600 mx-auto mb-3" />
              <h4 className="font-bold text-gray-800 dark:text-gray-200 text-lg">
                Không có dữ liệu
              </h4>
            </div>
          ) : (
            <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {products.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
