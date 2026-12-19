"use client";

import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import api from "@/lib/api";
import { adminPageInfo, adminRows } from "@/lib/query-results";
import { queryKeys } from "@/lib/query-keys";
import { useOptimisticAdminRows } from "@/lib/admin-list-mutations";
import { buildCategoryRows } from "./category-tree";
import type { Category } from "./types";

export default function useCategoriesList() {
  const [search, setSearch] = useState("");
  const [expandedIds, setExpandedIds] = useState<Set<number>>(new Set());

  const categoriesQuery = useQuery({
    queryKey: queryKeys.adminCategories({ categoryTree: true }),
    queryFn: async ({ signal }) => {
      const rows: Category[] = [];
      let page = 1;
      let lastPage = 1;
      do {
        signal.throwIfAborted();
        const { data } = await api.get("/admin/categories", {
          params: { page, per_page: 100 },
        });
        signal.throwIfAborted();
        rows.push(...adminRows<Category>(data));
        lastPage = adminPageInfo(data)?.lastPage ?? 1;
        page += 1;
      } while (page <= lastPage);
      return rows;
    },
  });

  const { rows: categories, isPending } = useOptimisticAdminRows<Category>(
    "categories",
    categoriesQuery.data,
  );
  const categoryById = useMemo(
    () => new Map(categories.map((c) => [c.id, c] as const)),
    [categories],
  );
  const visibleRows = useMemo(
    () => buildCategoryRows(categories, expandedIds, search),
    [categories, expandedIds, search],
  );
  const loading = categoriesQuery.isLoading;

  useEffect(() => {
    if (categoriesQuery.isError) {
      toast.error("Không thể tải danh sách danh mục");
    }
  }, [categoriesQuery.isError]);

  const toggleExpanded = (id: number) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return {
    search,
    setSearch,
    categories,
    categoryById,
    visibleRows,
    loading,
    isPending,
    toggleExpanded,
  };
}
