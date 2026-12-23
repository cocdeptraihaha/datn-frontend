"use client";

import { useEffect, useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import api from "@/lib/api";
import { unwrapList, unwrapMeta } from "@/lib/apiEnvelope";
import { adminPageInfo, type AdminPageInfo } from "@/lib/query-results";
import type {
  AfterSalesListMeta,
  AfterSalesRequestRow,
  AfterSalesTabId,
} from "./types";

export function useAfterSalesList(
  tenantId: string,
  initialSearch = "",
  initialOrderId = "",
) {
  const [tab, setTabState] = useState<AfterSalesTabId>("all");
  const [search, setSearch] = useState(initialSearch);
  const [orderId, setOrderIdState] = useState(initialOrderId.trim());
  const [type, setType] = useState("");
  const [page, setPage] = useState(1);

  const normalizedOrderId = /^[1-9]\d*$/.test(orderId.trim())
    ? orderId.trim()
    : "";

  const params: Record<string, string | number> = {};
  if (tab !== "all") params.status_group = tab;
  if (search.trim()) params.search = search.trim();
  if (normalizedOrderId) params.order_id = normalizedOrderId;
  if (type) params.type = type;
  if (page > 1) params.page = page;

  const query = useQuery({
    queryKey: ["admin", "after-sales", tenantId, params],
    queryFn: async ({ signal }) =>
      (
        await api.get("/admin/after-sales", {
          params,
          signal,
          headers: { "X-Tenant-Id": tenantId },
        })
      ).data,
    placeholderData: keepPreviousData,
    retry: false,
  });

  useEffect(() => {
    if (query.isError) {
      console.error("[admin-after-sales] load error", query.error);
    }
  }, [query.isError, query.error]);

  const rows = unwrapList<AfterSalesRequestRow>(query.data);
  const pageInfo: AdminPageInfo | null = adminPageInfo(query.data);
  const meta = unwrapMeta(query.data) as AfterSalesListMeta;
  const statusCounts: Record<string, number> =
    meta.status_counts && typeof meta.status_counts === "object"
      ? meta.status_counts
      : {};

  const setTab = (next: AfterSalesTabId) => {
    setTabState(next);
    setPage(1);
  };
  const setSearchValue = (value: string) => {
    setSearch(value);
    setPage(1);
  };
  const setTypeFilter = (value: string) => {
    setType(value);
    setPage(1);
  };
  const setOrderId = (value: string) => {
    setOrderIdState(value);
    setPage(1);
  };
  const clearFilters = () => {
    setSearch("");
    setType("");
    setOrderIdState("");
    setPage(1);
  };

  return {
    tab,
    setTab,
    search,
    setSearch: setSearchValue,
    orderId: normalizedOrderId,
    setOrderId,
    type,
    setType: setTypeFilter,
    page,
    setPage,
    query,
    rows,
    pageInfo,
    meta,
    statusCounts,
    hasFilters: Boolean(search.trim() || type || normalizedOrderId),
    clearFilters,
  };
}

export type AfterSalesListState = ReturnType<typeof useAfterSalesList>;
