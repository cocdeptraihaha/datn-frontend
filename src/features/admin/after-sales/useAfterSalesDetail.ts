"use client";

import { useQuery } from "@tanstack/react-query";
import api from "@/lib/api";
import { unwrapEntity } from "@/lib/apiEnvelope";
import type { AfterSalesRequestRow } from "./types";

export const afterSalesDetailKey = (
  tenantId: string,
  id: string | number | null,
) => ["admin", "after-sales", tenantId, "detail", String(id ?? "")] as const;

export function useAfterSalesDetail(
  tenantId: string,
  id: string | number | null,
  enabled = true,
) {
  return useQuery({
    queryKey: afterSalesDetailKey(tenantId, id),
    queryFn: async ({ signal }) => {
      const response = await api.get(`/admin/after-sales/${id}`, {
        signal,
        headers: { "X-Tenant-Id": tenantId },
      });
      const row = unwrapEntity<AfterSalesRequestRow>(response.data);
      if (!row) throw new Error("Missing after-sales request in response");
      return row;
    },
    enabled: enabled && id !== null,
    staleTime: 0,
    retry: false,
  });
}
