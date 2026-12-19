"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import api from "@/lib/api";
import { adminPageInfo, adminRows } from "@/lib/query-results";
import { useAdminListQuery } from "@/features/admin/queries";
import type { AdminProductRow } from "@/lib/admin-products";
import {
  removeAdminRow,
  useAdminListMutation,
  useOptimisticAdminRows,
} from "@/lib/admin-list-mutations";

export default function useProductList() {
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [page, setPage] = useState(1);

  const categoriesQuery = useAdminListQuery("categories");
  const params = {
    ...(page > 1 ? { page } : {}),
    ...(search ? { search } : {}),
    ...(categoryFilter ? { category_id: categoryFilter } : {}),
  };
  const productsQuery = useAdminListQuery("products", params);
  const mutateProduct = useAdminListMutation<AdminProductRow>("products", true);

  const categories = adminRows<{ id: number; name: string }>(
    categoriesQuery.data,
  );
  const { rows: products, isPending } = useOptimisticAdminRows<AdminProductRow>(
    "products",
    productsQuery.data,
    params,
  );
  const pageInfo = adminPageInfo(productsQuery.data);
  const loading = productsQuery.isLoading;

  useEffect(() => {
    if (productsQuery.isError) {
      toast.error("Không thể tải danh sách sản phẩm");
    }
  }, [productsQuery.isError]);

  const handleSearchChange = (value: string) => {
    setSearch(value);
    setPage(1);
  };

  const handleCategoryChange = (value: string) => {
    setCategoryFilter(value);
    setPage(1);
  };

  const handleDelete = async (id: number) => {
    if (
      !confirm(
        "Bạn có chắc chắn muốn xóa sản phẩm này cùng toàn bộ biến thể?",
      )
    )
      return;

    try {
      await mutateProduct(id, removeAdminRow(id), () =>
        api.delete(`/admin/products/${id}`),
      );
      toast.success("Xóa sản phẩm thành công");
      if (products.length === 1 && page > 1) {
        setPage((currentPage) =>
          currentPage === page ? page - 1 : currentPage,
        );
      }
    } catch {
      toast.error("Không thể xóa sản phẩm");
    }
  };

  return {
    search,
    categoryFilter,
    categories,
    products,
    pageInfo,
    loading,
    isPending,
    isFetching: productsQuery.isFetching,
    handleSearchChange,
    handleCategoryChange,
    handleDelete,
    setPage,
  };
}
