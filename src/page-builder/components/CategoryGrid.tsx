"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, FolderTree } from "lucide-react";
import api from "@/lib/api";
import { unwrapList } from "@/lib/apiEnvelope";
import { queryKeys } from "@/lib/query-keys";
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
  const railRef = useRef<HTMLDivElement | null>(null);
  const [canScroll, setCanScroll] = useState({ start: false, end: false });
  // The editor runs on the root host where only /api/admin/* exists; the public
  // storefront endpoints are served on tenant hosts only.
  const isAdminPreview = (usePathname() ?? "").startsWith("/admin");
  const safeLimit = Math.min(Math.max(Number(limit) || 6, 1), 24);
  const params = { per_page: safeLimit };

  const query = useQuery({
    queryKey: isAdminPreview ? queryKeys.adminCategories(params) : queryKeys.categories(params),
    queryFn: async () =>
      (await api.get(isAdminPreview ? "/admin/categories" : "/categories", { params })).data,
  });

  const categories = useMemo<CategoryItem[]>(
    () => unwrapList<CategoryItem>(query.data).slice(0, safeLimit),
    [query.data, safeLimit],
  );
  const loading = query.isPending;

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
    "absolute top-1/2 z-10 flex h-11 w-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-tenant-foreground/10 bg-tenant-surface/95 text-tenant-foreground/70 shadow-lg shadow-tenant-foreground/10 backdrop-blur transition-colors hover:border-tenant-foreground/20 hover:text-tenant-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary focus-visible:ring-offset-2";

  return (
    <section className="space-y-5 max-sm:space-y-3">
      {title ? (
        <h2 className="break-words text-xl font-bold tracking-tight text-tenant-foreground sm:text-[1.375rem]">{title}</h2>
      ) : null}

      {loading ? (
        <div className="flex gap-3 overflow-hidden sm:gap-4">
          {Array.from({ length: Math.min(Math.max(Number(limit) || 6, 1), 6) }).map((_, index) => (
            <div
              key={index}
              className={`flex flex-col items-center gap-3 rounded-2xl border border-tenant-foreground/10 bg-tenant-surface p-4 ${cardWidthClass}`}
            >
              <div className="h-16 w-16 animate-pulse rounded-2xl bg-tenant-background sm:h-20 sm:w-20" />
              <div className="h-3 w-14 animate-pulse rounded-full bg-tenant-background" />
            </div>
          ))}
        </div>
      ) : categories.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-tenant-foreground/10 bg-tenant-surface/70 px-4 py-10 text-center sf-muted">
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
                className={`group flex cursor-pointer flex-col items-center gap-3 rounded-2xl border border-tenant-foreground/10 bg-tenant-surface p-4 text-center shadow-sm shadow-tenant-foreground/[0.02] transition-all hover:-translate-y-0.5 hover:border-tenant-primary/30 hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary ${cardWidthClass}`}
              >
                {category.media?.url ? (
                  <div className="relative h-16 w-16 overflow-hidden rounded-2xl bg-tenant-background ring-1 ring-tenant-foreground/5 sm:h-20 sm:w-20">
                    <Image
                      src={category.media.url}
                      alt={category.name}
                      fill
                      sizes="80px"
                      className="object-cover transition-transform duration-300 group-hover:scale-110"
                    />
                  </div>
                ) : (
                  <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-tenant-primary text-tenant-primary-foreground transition-transform duration-300 group-hover:scale-105 sm:h-20 sm:w-20">
                    <FolderTree className="h-6 w-6 sm:h-7 sm:w-7" />
                  </div>
                )}
                <span className="line-clamp-2 max-w-full break-words text-xs font-semibold text-tenant-foreground underline-offset-4 group-hover:underline sm:text-sm max-sm:text-sm">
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
