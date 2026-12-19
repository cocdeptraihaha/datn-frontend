"use client";

import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import api from "@/lib/api";
import { unwrapList, unwrapMeta } from "@/lib/apiEnvelope";
import { adminPageInfo, type AdminPageInfo } from "@/lib/query-results";
import type { OrderRefundRow } from "@/components/admin/paymentOperations";

export function useRefundList(tenantId: string) {
  const [page, setPage] = useState(1);

  const query = useQuery({
    queryKey: ["admin", "refunds", tenantId, page],
    queryFn: async ({ signal }) =>
      (
        await api.get("/admin/refunds", {
          params: { page },
          signal,
          headers: { "X-Tenant-Id": tenantId },
        })
      ).data,
    retry: false,
  });

  useEffect(() => {
    if (query.isError) {
      console.error("[admin-refunds] load error", query.error);
    }
  }, [query.isError, query.error]);

  const rows = unwrapList<OrderRefundRow>(query.data);
  const pageInfo: AdminPageInfo | null = adminPageInfo(query.data);
  const meta = unwrapMeta(query.data);

  return { page, setPage, query, rows, pageInfo, meta };
}

export type RefundListState = ReturnType<typeof useRefundList>;
