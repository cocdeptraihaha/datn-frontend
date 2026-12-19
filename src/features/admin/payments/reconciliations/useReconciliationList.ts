"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import api from "@/lib/api";
import { unwrapList, unwrapMeta } from "@/lib/apiEnvelope";
import { adminPageInfo, type AdminPageInfo } from "@/lib/query-results";
import { buildReconciliationParams } from "./reconciliation-params";
import type { ReconciliationRow, ReconciliationStatus } from "./types";

export function useReconciliationList(tenantId: string) {
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState<ReconciliationStatus>("open");
  const [orderIdFilter, setOrderIdFilter] = useState("");

  const params = buildReconciliationParams(statusFilter, orderIdFilter, page);

  const query = useQuery({
    queryKey: ["admin", "payment-reconciliations", tenantId, params],
    queryFn: async ({ signal }) =>
      (
        await api.get("/admin/payment-reconciliations", {
          params,
          signal,
          headers: { "X-Tenant-Id": tenantId },
        })
      ).data,
    retry: false,
  });

  const rows = unwrapList<ReconciliationRow>(query.data);
  const pageInfo: AdminPageInfo | null = adminPageInfo(query.data);
  const meta = unwrapMeta(query.data);
  const hasActiveFilters =
    statusFilter !== "open" || Boolean(orderIdFilter.trim());

  const changeStatusFilter = (value: ReconciliationStatus) => {
    setStatusFilter(value);
    setPage(1);
  };

  const changeOrderIdFilter = (value: string) => {
    setOrderIdFilter(value);
    setPage(1);
  };

  const resetFilters = () => {
    setStatusFilter("open");
    setOrderIdFilter("");
    setPage(1);
  };

  return {
    page,
    setPage,
    statusFilter,
    orderIdFilter,
    changeStatusFilter,
    changeOrderIdFilter,
    query,
    rows,
    pageInfo,
    meta,
    hasActiveFilters,
    resetFilters,
  };
}

export type ReconciliationListState = ReturnType<typeof useReconciliationList>;
