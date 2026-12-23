"use client";

import { useQuery } from "@tanstack/react-query";
import api from "@/lib/api";
import { unwrapList } from "@/lib/apiEnvelope";
import type { AfterSalesRequestRow } from "@/features/admin/after-sales/types";

export const orderAfterSalesKey = (
  tenantId: string,
  orderId: number | string,
) =>
  [
    "admin",
    "after-sales",
    "order",
    tenantId,
    String(orderId),
  ] as const;

export function useOrderAfterSalesQuery(
  tenantId: string | null | undefined,
  orderId: number | string | null | undefined,
  enabled: boolean,
) {
  const hasTarget = Boolean(tenantId) && orderId !== null && orderId !== undefined && orderId !== "";
  return useQuery({
    queryKey: orderAfterSalesKey(tenantId ?? "", String(orderId ?? "")),
    queryFn: async ({ signal }) => {
      const response = await api.get("/admin/after-sales", {
        params: { order_id: orderId, per_page: 100 },
        signal,
        headers: { "X-Tenant-Id": tenantId },
      });
      const rows = unwrapList<AfterSalesRequestRow>(response.data);
      // Keep the contract exact even if an upstream proxy or cache returns a
      // broader page: this section must never show another order's request.
      return rows.filter(
        (row) =>
          row.order_id !== null &&
          row.order_id !== undefined &&
          String(row.order_id) === String(orderId),
      );
    },
    enabled: enabled && hasTarget,
    staleTime: 0,
    retry: false,
  });
}
