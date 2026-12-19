"use client";

import { useCallback } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import api from "@/lib/api";
import { queryKeys, type ListParams } from "@/lib/query-keys";

export const useSuperadminListQuery = (resource: string, params?: ListParams, enabled = true) =>
  useQuery({
    queryKey: queryKeys.superadminList(resource, params),
    queryFn: async () => (await api.get(`/superadmin/${resource}`, { params })).data,
    enabled,
  });

export const useSuperadminInvalidate = () => {
  const queryClient = useQueryClient();
  return useCallback(
    (resource: string) => {
      void queryClient.invalidateQueries({ queryKey: ["superadmin", resource] });
    },
    [queryClient],
  );
};
