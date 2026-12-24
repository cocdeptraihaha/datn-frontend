"use client";

import { useCallback } from "react";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import api from "@/lib/api";
import { queryKeys, type ListParams } from "@/lib/query-keys";
import { useAdminAccess } from "@/components/admin/AdminAccessProvider";
import { fetchSitePages } from "@/page-builder/services/site-pages";

export const adminListQueryOptions = (resource: string, params?: ListParams) => ({
  queryKey: queryKeys.adminList(resource, params),
  queryFn: async () => (await api.get(`/admin/${resource}`, { params })).data,
});

export type AdminDashboardParams = {
  from: string;
  to: string;
  group_by: string;
};

export const adminDashboardQueryOptions = (
  tenantId: string | null,
  filters?: AdminDashboardParams,
) => {
  const params = filters
    ? { from: filters.from, to: filters.to, group_by: filters.group_by }
    : undefined;
  const headers = tenantId ? { "X-Tenant-Id": tenantId } : undefined;

  return {
    queryKey: params
      ? ([...queryKeys.adminDashboard, tenantId, params] as const)
      : ([...queryKeys.adminDashboard, tenantId] as const),
    queryFn: async () =>
      (
        await api.get("/admin/dashboard", params ? { params, headers } : { headers })
      ).data,
    enabled: Boolean(tenantId),
  };
};

export const sitePagesQueryOptions = {
  queryKey: queryKeys.adminList("site-pages"),
  queryFn: () => fetchSitePages(),
};

export const useAdminListQuery = (resource: string, params?: ListParams, enabled = true) =>
  useQuery({
    ...adminListQueryOptions(resource, params),
    enabled,
    placeholderData: keepPreviousData,
  });

export const useAdminPrefetch = () => {
  const queryClient = useQueryClient();
  const { tenantId } = useAdminAccess();
  return useCallback(
    (href: string) => {
      switch (href) {
        case "/admin":
          void queryClient.prefetchQuery(adminDashboardQueryOptions(tenantId));
          return;
        case "/admin/online-store/pages":
          void queryClient.prefetchQuery(sitePagesQueryOptions);
          return;
        case "/admin/variant-attributes":
          void queryClient.prefetchQuery(adminListQueryOptions("attributes"));
          return;
        case "/admin/orders":
        case "/admin/after-sales":
        case "/admin/customers":
        case "/admin/categories":
        case "/admin/products":
        case "/admin/reviews":
        case "/admin/media":
        case "/admin/staff":
        case "/admin/discounts":
        case "/admin/locations":
          void queryClient.prefetchQuery(
            adminListQueryOptions(href.replace("/admin/", "")),
          );
          return;
        default:
          return;
      }
    },
    [queryClient, tenantId],
  );
};

export { useAdminInvalidate } from "@/lib/admin-queries";
