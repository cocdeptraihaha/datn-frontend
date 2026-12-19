"use client";

import { useQuery } from "@tanstack/react-query";
import { fetchProvinces, fetchWards } from "@/lib/provinces";
import { queryKeys } from "@/lib/query-keys";

const ADMINISTRATIVE_STALE_TIME = 24 * 60 * 60 * 1000;

export const useProvincesQuery = () =>
  useQuery({
    queryKey: queryKeys.provinces,
    queryFn: fetchProvinces,
    staleTime: ADMINISTRATIVE_STALE_TIME,
    gcTime: ADMINISTRATIVE_STALE_TIME,
    retry: 1,
  });

export const useWardsQuery = (provinceCode: number | null) =>
  useQuery({
    queryKey: queryKeys.wards(provinceCode ?? 0),
    queryFn: () => fetchWards(provinceCode as number),
    enabled: Boolean(provinceCode),
    staleTime: ADMINISTRATIVE_STALE_TIME,
    gcTime: ADMINISTRATIVE_STALE_TIME,
    retry: 1,
  });
