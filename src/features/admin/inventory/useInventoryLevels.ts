"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { adminPageInfo } from "@/lib/query-results";
import { toast } from "sonner";
import { useAdminListQuery } from "@/features/admin/queries";
import { unwrapMeta } from "@/lib/apiEnvelope";
import { useOptimisticAdminRows } from "@/lib/admin-list-mutations";
import type { InventoryLevel, InventoryLocation } from "./types";

export default function useInventoryLevels() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const filterInUrl = searchParams.get("low_stock") === "1";
  const [lowStock, setLowStock] = useState(filterInUrl);
  const [previousFilterInUrl, setPreviousFilterInUrl] = useState(filterInUrl);
  const [page, setPage] = useState(1);
  if (previousFilterInUrl !== filterInUrl) {
    setPreviousFilterInUrl(filterInUrl);
    setLowStock(filterInUrl);
    setPage(1);
  }
  const changeLowStock = (enabled: boolean) => {
    setLowStock(enabled);
    setPage(1);
    const next = new URLSearchParams(searchParams.toString());
    if (enabled) next.set("low_stock", "1"); else next.delete("low_stock");
    if (next.toString() !== searchParams.toString()) router.replace(next.size ? `${pathname}?${next}` : pathname, { scroll: false });
  };
  const [selectedLocation, setSelectedLocation] = useState<string>("all");
  const [search, setSearch] = useState("");

  const params: Record<string, string> = {};
  if (selectedLocation !== "all") params.location_id = selectedLocation;
  if (search) params.search = search;
  if (lowStock) params.low_stock = "1";
  if (page > 1) params.page = String(page);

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
    setSelectedLocation: (value: string) => { setSelectedLocation(value); setPage(1); },
    search,
    setSearch: (value: string) => { setSearch(value); setPage(1); },
    lowStock,
    setLowStock: changeLowStock,
    pageInfo: adminPageInfo(inventoryQuery.data),
    setPage,
    levels,
    locations,
    loading,
    isPending,
    refetch: inventoryQuery.refetch,
    handleSearchSubmit,
  };
}
