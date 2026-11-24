"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { ArrowRight, FolderTree } from "lucide-react";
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
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 sm:gap-4 lg:grid-cols-6">
          {Array.from({ length: Math.min(Math.max(Number(limit) || 6, 1), 6) }).map((_, index) => (
            <div
              key={index}
              className="flex flex-col items-center gap-3 rounded-2xl border border-slate-200/70 bg-white p-4"
            >
              <div className="h-16 w-16 animate-pulse rounded-2xl bg-slate-100 sm:h-20 sm:w-20" />
              <div className="h-3 w-14 animate-pulse rounded-full bg-slate-100" />
            </div>
          ))}
        </div>
      ) : categories.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-slate-200 bg-white/70 py-10 text-slate-400">
          <FolderTree className="h-7 w-7" />
          <p className="text-sm">Chưa có danh mục để hiển thị.</p>
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 sm:gap-4 lg:grid-cols-6">
          {categories.map((category) => (
            <Link
              key={category.id}
              href={`/collections/${category.slug}`}
              className="group flex cursor-pointer flex-col items-center gap-3 rounded-2xl border border-slate-200/70 bg-white p-4 text-center shadow-sm shadow-slate-900/[0.02] transition-all hover:-translate-y-0.5 hover:border-tenant-primary/30 hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary"
            >
              {category.media?.url ? (
                <div className="relative h-16 w-16 overflow-hidden rounded-2xl bg-slate-50 ring-1 ring-slate-900/5 sm:h-20 sm:w-20">
                  <Image
                    src={category.media.url}
                    alt={category.name}
                    fill
                    sizes="80px"
                    className="object-cover transition-transform duration-300 group-hover:scale-110"
                  />
                </div>
              ) : (
                <div className="sf-tint flex h-16 w-16 items-center justify-center rounded-2xl text-tenant-primary ring-1 ring-tenant-primary/10 transition-transform duration-300 group-hover:scale-105 sm:h-20 sm:w-20">
                  <FolderTree className="h-6 w-6 sm:h-7 sm:w-7" />
                </div>
              )}
              <span className="line-clamp-2 text-xs font-semibold text-slate-700 transition-colors group-hover:text-tenant-primary sm:text-sm">
                {category.name}
              </span>
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}
