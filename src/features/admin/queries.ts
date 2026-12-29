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

type TenantAdminRead<T> = {
  resource: string;
  tenantId: string | null;
  params?: ListParams;
  memberScope?: string;
  parse: (payload: unknown) => T;
  enabled?: boolean;
};

type TenantAdminReadLifecycle = {
  staleTime?: number;
  refetchOnWindowFocus?: boolean;
  refetchOnReconnect?: boolean;
  retryOnMount?: boolean;
  refetchOnMount?: boolean;
};

/**
 * Scoped read-only admin requests. Unlike legacy list queries, never show
 * previous-key placeholder data (even if a global default enables it).
 * An explicit tenant header and abort signal bind each request to the same
 * scope as its cache key. Callers still enforce their own feature permissions.
 */
export const adminTenantReadQueryOptions = <T,>({
  resource, tenantId, params, memberScope, parse, enabled = true,
}: TenantAdminRead<T>) => ({
  queryKey: queryKeys.adminTenantRead(resource, tenantId, params, memberScope),
  queryFn: async ({ signal }: { signal: AbortSignal }): Promise<T> => {
    // Manual refetch must also fail closed when there is no active tenant.
    if (!tenantId || !enabled) throw new Error("Admin tenant read is unavailable.");
    const response = await api.get(`/admin/${resource}`, {
      ...(params ? { params } : {}),
      headers: { "X-Tenant-Id": tenantId },
      signal,
    });
    return parse(response.data);
  },
  enabled: Boolean(tenantId) && enabled,
  placeholderData: () => undefined,
  retry: false as const,
});

export const useAdminTenantReadQuery = <T,>(
  read: TenantAdminRead<T>,
  lifecycle: TenantAdminReadLifecycle = {},
) => useQuery({ ...adminTenantReadQueryOptions(read), ...lifecycle });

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
  const { tenantId, accessReady, can } = useAdminAccess();
  return useCallback(
    (href: string) => {
      switch (href) {
        case "/admin":
          if (accessReady && can("dashboard.view")) {
            void queryClient.prefetchQuery(adminDashboardQueryOptions(tenantId));
          }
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
    [queryClient, tenantId, accessReady, can],
  );
};

export { useAdminInvalidate } from "@/lib/admin-queries";
