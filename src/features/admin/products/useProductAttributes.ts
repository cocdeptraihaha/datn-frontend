"use client";

import { adminRows } from "@/lib/query-results";
import { useAdminListQuery } from "@/features/admin/queries";
import { useAdminAccess } from "@/components/admin/AdminAccessProvider";
import type { ProductAttribute } from "./types";

export default function useProductAttributes() {
  const { can, tenantId, loading: accessLoading } = useAdminAccess();
  const hasGrant = Boolean(tenantId) && !accessLoading && can("attributes.view");
  const attributesQuery = useAdminListQuery("attributes", undefined, hasGrant);
  const attributes = hasGrant
    ? adminRows<ProductAttribute>(attributesQuery.data)
    : [];
  const attributesLoaded = hasGrant && attributesQuery.isSuccess;

  return {
    can,
    tenantId,
    accessLoading,
    hasGrant,
    attributesQuery,
    attributes,
    attributesLoaded,
  };
}
