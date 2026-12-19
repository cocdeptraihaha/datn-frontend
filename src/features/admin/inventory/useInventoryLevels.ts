"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useAdminListQuery } from "@/features/admin/queries";
import { unwrapMeta } from "@/lib/apiEnvelope";
import { useOptimisticAdminRows } from "@/lib/admin-list-mutations";
import type { InventoryLevel, InventoryLocation } from "./types";

export default function useInventoryLevels() {
  const [selectedLocation, setSelectedLocation] = useState<string>("all");
  const [search, setSearch] = useState("");

  const params: Record<string, string> = {};
  if (selectedLocation !== "all") params.location_id = selectedLocation;
  if (search) params.search = search;

  const inventoryQuery = useAdminListQuery("inventory/levels", params);
  const { rows: levels, isPending } = useOptimisticAdminRows<InventoryLevel>(
    "inventory/levels",
    inventoryQuery.data,
    params,
  );
  const locations: InventoryLocation[] =
    (unwrapMeta(inventoryQuery.data).locations as InventoryLocation[]) ?? [];
  const loading = inventoryQuery.isLoading;

  useEffect(() => {
    if (inventoryQuery.isError) {
      toast.error(
        (inventoryQuery.error as { response?: { data?: { message?: string } } })
          .response?.data?.message || "Lỗi tải dữ liệu tồn kho",
      );
    }
  }, [inventoryQuery.isError, inventoryQuery.error]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void inventoryQuery.refetch();
  };

  return {
    selectedLocation,
    setSelectedLocation,
    search,
    setSearch,
    levels,
    locations,
    loading,
    isPending,
    refetch: inventoryQuery.refetch,
    handleSearchSubmit,
  };
}
