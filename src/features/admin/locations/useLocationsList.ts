"use client";

import { useAdminListQuery } from "@/features/admin/queries";
import { useOptimisticAdminRows } from "@/lib/admin-list-mutations";
import type { Location } from "./types";

export default function useLocationsList() {
  const locationsQuery = useAdminListQuery("locations");
  const { rows: locations, isPending } = useOptimisticAdminRows<Location>(
    "locations",
    locationsQuery.data,
  );

  return {
    locations,
    isPending,
    loading: locationsQuery.isLoading,
    isError: locationsQuery.isError,
  };
}
