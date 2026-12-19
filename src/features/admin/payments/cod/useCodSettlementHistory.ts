"use client";

import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import api from "@/lib/api";
import { unwrapList, unwrapMeta } from "@/lib/apiEnvelope";
import { adminPageInfo, type AdminPageInfo } from "@/lib/query-results";
import type { CodSettlement } from "./types";

export function useCodSettlementHistory(tenantId: string) {
  const [page, setPage] = useState(1);
  const headers = { "X-Tenant-Id": tenantId };

  const query = useQuery({
    queryKey: ["admin", "cod-settlements", tenantId, page],
    queryFn: async ({ signal }) =>
      (
        await api.get("/admin/cod-settlements", {
          params: { page },
          signal,
          headers,
        })
      ).data,
    retry: false,
  });

  useEffect(() => {
    if (query.isError) {
      console.error("[admin-cod-settlements] load error", query.error);
    }
  }, [query.isError, query.error]);

  const rows = unwrapList<CodSettlement>(query.data);
  const pageInfo: AdminPageInfo | null = adminPageInfo(query.data);
  const meta = unwrapMeta(query.data);

  return { page, setPage, query, rows, pageInfo, meta };
}

export type CodSettlementHistoryState = ReturnType<
  typeof useCodSettlementHistory
>;
