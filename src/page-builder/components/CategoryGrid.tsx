"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { FolderTree, Loader2 } from "lucide-react";
import api from "@/lib/api";
import type { CategoryGridProps } from "@/page-builder/types";

type CategoryItem = {
  id: number;
  name: string;
  slug: string;
  parent_id?: number | null;
  media?: { url?: string } | null;
};

export default function CategoryGrid({ title, limit = 6 }: CategoryGridProps) {
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  // The editor runs on the root host where only /api/admin/* exists; the public
  // storefront endpoints are served on tenant hosts only.
  const isAdminPreview = (usePathname() ?? "").startsWith("/admin");

  useEffect(() => {
    let active = true;
    const safeLimit = Math.min(Math.max(Number(limit) || 6, 1), 24);

    const load = async () => {
      setLoading(true);
      try {
        const res = isAdminPreview
          ? await api.get("/admin/categories", { params: { per_page: safeLimit } })
          : await api.get("/categories", { params: { per_page: safeLimit } });
        const rows = isAdminPreview
          ? res.data?.data ?? []
          : res.data?.data ?? res.data ?? [];
        if (active) setCategories(Array.isArray(rows) ? rows.slice(0, safeLimit) : []);
      } catch {
        if (active) setCategories([]);
      } finally {
        if (active) setLoading(false);
      }
    };

    load();

    return () => {
      active = false;
    };
  }, [limit, isAdminPreview]);

  return (
    <section className="space-y-4">
      {title ? (
        <h2 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-white">{title}</h2>
      ) : null}

      {loading ? (
        <div className="flex items-center gap-2 py-8 text-sm text-gray-500 dark:text-gray-400">
          <Loader2 className="h-4 w-4 animate-spin" />
          Đang tải danh mục...
        </div>
      ) : categories.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-gray-200 bg-white py-12 text-gray-400 dark:border-gray-800 dark:bg-gray-900">
          <FolderTree className="h-8 w-8" />
          <p className="text-sm">Chưa có danh mục để hiển thị.</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
          {categories.map((category) => (
            <Link
              key={category.id}
              href={`/collections/${category.slug}`}
              className="group overflow-hidden rounded-2xl border border-gray-100 bg-white text-sm font-semibold text-gray-900 shadow-sm transition-colors hover:border-indigo-200 hover:text-indigo-600 dark:border-gray-800 dark:bg-gray-900 dark:text-white dark:hover:border-indigo-800 dark:hover:text-indigo-400"
            >
              {category.media?.url ? (
                <div className="relative aspect-[4/3] w-full bg-gray-50 dark:bg-gray-800">
                  <Image
                    src={category.media.url}
                    alt={category.name}
                    fill
                    sizes="(max-width: 640px) 50vw, 33vw"
                    className="object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                </div>
              ) : null}
              <span className="block p-5">{category.name}</span>
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}
