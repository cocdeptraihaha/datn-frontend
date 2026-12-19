"use client";

import { useState } from "react";
import { adminPageInfo, adminRows } from "@/lib/query-results";
import { useAdminListQuery } from "@/features/admin/queries";
import { unwrapMeta } from "@/lib/apiEnvelope";
import type { Customer, CustomerSummary } from "./types";

export default function useCustomersList() {
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [selectedCustomerId, setSelectedCustomerId] = useState<number | null>(
    null,
  );

  const customersQuery = useAdminListQuery("customers", {
    ...(page > 1 ? { page } : {}),
    ...(search ? { search } : {}),
  });

  const customers = adminRows<Customer>(customersQuery.data);
  const pageInfo = adminPageInfo(customersQuery.data);
  const summary = unwrapMeta(customersQuery.data).summary as
    | CustomerSummary
    | undefined;
  const loading = customersQuery.isLoading;

  const handleSearch = (event: React.FormEvent) => {
    event.preventDefault();
    setSearch(searchInput.trim());
    setPage(1);
  };

  const clearFilters = () => {
    setSearchInput("");
    setSearch("");
    setPage(1);
  };

  return {
    customers,
    pageInfo,
    summary,
    loading,
    isFetching: customersQuery.isFetching,
    searchInput,
    setSearchInput,
    search,
    page,
    setPage,
    selectedCustomerId,
    setSelectedCustomerId,
    handleSearch,
    clearFilters,
  };
}
