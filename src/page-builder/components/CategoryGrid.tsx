"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { ChevronLeft, ChevronRight, FolderTree } from "lucide-react";
import api from "@/lib/api";
import type { CategoryGridProps } from "@/page-builder/types";

type CategoryItem = {
  id: number;
  name: string;
  slug: string;
  parent_id?: number | null;
  media?: { url?: string } | null;
};

const cardWidthClass = "w-32 shrink-0 snap-start sm:w-36 lg:w-40";

export default function CategoryGrid({ title, limit = 6 }: CategoryGridProps) {
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const railRef = useRef<HTMLDivElement | null>(null);
  const [canScroll, setCanScroll] = useState({ start: false, end: false });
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

  const updateScrollState = useCallback(() => {
    const rail = railRef.current;
    if (!rail) return;

    const maxScrollLeft = rail.scrollWidth - rail.clientWidth;
    const next = {
      start: rail.scrollLeft > 4,
      end: maxScrollLeft - rail.scrollLeft > 4,
    };

    setCanScroll((current) =>
      current.start === next.start && current.end === next.end ? current : next,
    );
  }, []);

  useEffect(() => {
    const rail = railRef.current;
    if (!rail) return;

    updateScrollState();
    rail.addEventListener("scroll", updateScrollState, { passive: true });

    const observer =
      typeof ResizeObserver === "undefined" ? null : new ResizeObserver(updateScrollState);
    observer?.observe(rail);

    return () => {
      rail.removeEventListener("scroll", updateScrollState);
      observer?.disconnect();
    };
  }, [categories, loading, updateScrollState]);

  const scrollRail = (direction: -1 | 1) => {
    const rail = railRef.current;
    if (!rail) return;

    const reduceMotion =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    rail.scrollBy({
      left: direction * rail.clientWidth * 0.85,
      behavior: reduceMotion ? "auto" : "smooth",
    });
  };

  const arrowClass =
    "absolute top-1/2 z-10 flex h-11 w-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-slate-200 bg-white/95 text-slate-600 shadow-lg shadow-slate-900/10 backdrop-blur transition-colors hover:border-tenant-primary/30 hover:text-tenant-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary focus-visible:ring-offset-2";

  return (
    <section className="space-y-5">
      {title ? (
        <h2 className="text-2xl font-black tracking-tight text-slate-900">{title}</h2>
      ) : null}

      {loading ? (
        <div className="flex gap-3 overflow-hidden sm:gap-4">
          {Array.from({ length: Math.min(Math.max(Number(limit) || 6, 1), 6) }).map((_, index) => (
            <div
              key={index}
              className={`flex flex-col items-center gap-3 rounded-2xl border border-slate-200/70 bg-white p-4 ${cardWidthClass}`}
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
        <div className="relative">
          {canScroll.start ? (
            <button
              type="button"
              onClick={() => scrollRail(-1)}
              aria-label="Danh mục trước"
              className={`${arrowClass} -left-1.5 sm:-left-3`}
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
          ) : null}

          <div
            ref={railRef}
            role="region"
            aria-label={title || "Danh mục sản phẩm"}
            tabIndex={0}
            className="no-scrollbar flex snap-x snap-mandatory gap-3 overflow-x-auto px-0.5 py-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary focus-visible:ring-offset-2 sm:gap-4"
          >
            {categories.map((category) => (
              <Link
                key={category.id}
                href={`/collections/${category.slug}`}
                className={`group flex cursor-pointer flex-col items-center gap-3 rounded-2xl border border-slate-200/70 bg-white p-4 text-center shadow-sm shadow-slate-900/[0.02] transition-all hover:-translate-y-0.5 hover:border-tenant-primary/30 hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary ${cardWidthClass}`}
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

          {canScroll.end ? (
            <button
              type="button"
              onClick={() => scrollRail(1)}
              aria-label="Danh mục tiếp theo"
              className={`${arrowClass} -right-1.5 sm:-right-3`}
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          ) : null}
        </div>
      )}
    </section>
  );
}
