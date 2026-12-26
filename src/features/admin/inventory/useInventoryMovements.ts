"use client";

import { useAdminTenantReadQuery } from "@/features/admin/queries";
import { unwrapData, unwrapMeta } from "@/lib/apiEnvelope";
import type { ListParams } from "@/lib/query-keys";
import { adminPageInfo } from "@/lib/query-results";
import type { InventoryMovement } from "./types";

export function parseInventoryMovements(payload: unknown) {
  const rows = unwrapData<unknown>(payload);
  const meta = unwrapMeta(payload);
  const pageInfo = adminPageInfo(meta);

  // A malformed response must not be presented as an empty or zero report.
  if (
    !Array.isArray(rows) ||
    !pageInfo ||
    typeof meta.per_page !== "number" ||
    typeof meta.total !== "number"
  ) {
    throw new Error("Invalid inventory movement response");
  }

  return { rows: rows as InventoryMovement[], ...pageInfo };
}

export default function useInventoryMovements(tenantId: string, params: ListParams) {
  return useAdminTenantReadQuery({
    resource: "inventory/movements",
    tenantId,
    params,
    parse: parseInventoryMovements,
  }, { staleTime: 0 });
}
