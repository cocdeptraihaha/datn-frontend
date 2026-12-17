import { useCallback, useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import api from "@/lib/api";
import { unwrapData } from "@/lib/apiEnvelope";
import { adminPageInfo, adminRows, useSuperadminListQuery, type AdminPageInfo, type ListParams } from "@/lib/queries";
import { superadminEndpoint } from "@/lib/superadmin/contract";

export type ApiFieldErrors = Record<string, string[] | string>;

export const getApiStatus = (error: unknown): number | undefined => {
  const status = (error as { response?: { status?: unknown } } | null)?.response?.status;
  return typeof status === "number" ? status : undefined;
};

export const getApiErrorMessage = (error: unknown, fallback: string): string => {
  const data = (error as { response?: { data?: { message?: unknown } } } | null)?.response?.data;
  return typeof data?.message === "string" && data.message.trim() ? data.message : fallback;
};

export const getApiFieldErrors = (error: unknown): ApiFieldErrors => {
  const data = (error as { response?: { data?: { errors?: unknown } } } | null)?.response?.data;
  return data?.errors && typeof data.errors === "object" ? (data.errors as ApiFieldErrors) : {};
};

export const firstFieldError = (errors: ApiFieldErrors, field: string): string | undefined => {
  const value = errors[field];
  if (Array.isArray(value)) return value[0];
  return typeof value === "string" ? value : undefined;
};

/** 404/405/501 ở endpoint danh sách nghĩa là API chưa được triển khai. */
export const isApiUnavailable = (error: unknown): boolean => {
  const status = getApiStatus(error);
  return status === 404 || status === 405 || status === 501;
};

export const isForbidden = (error: unknown): boolean => getApiStatus(error) === 403;

export const isNotFound = (error: unknown): boolean => getApiStatus(error) === 404;

/** Lỗi mà form nên giữ nguyên dữ liệu và hiển thị thông báo chung. */
export const describeMutationError = (error: unknown, fallback: string): string => {
  const status = getApiStatus(error);
  if (isApiUnavailable(error)) {
    return `API chưa sẵn sàng (${status}). Vui lòng báo lại phần hợp đồng còn thiếu.`;
  }
  if (status === 403) return "Bạn không có quyền thực hiện thao tác này.";
  return getApiErrorMessage(error, fallback);
};

export function useSuperAdminList<T>(
  resource: string,
  params?: ListParams,
  enabled = true,
): {
  rows: T[];
  pageInfo: AdminPageInfo | null;
  data: unknown;
  isLoading: boolean;
  isFetching: boolean;
  isError: boolean;
  error: unknown;
  refetch: () => Promise<unknown>;
} {
  const query = useSuperadminListQuery(resource, params, enabled);
  return useMemo(
    () => ({
      ...query,
      rows: adminRows<T>(query.data),
      pageInfo: adminPageInfo(query.data),
      refetch: () => query.refetch(),
    }),
    [query],
  );
}

export function useSuperAdminDetail<T>(resource: string, id: string | number, enabled = true) {
  return useQuery({
    queryKey: ["superadmin", resource, "detail", String(id)],
    queryFn: async () =>
      (await api.get(superadminEndpoint(resource, String(id)))).data as unknown,
    enabled: enabled && Boolean(id),
    select: (payload) => unwrapData<T | null>(payload) ?? null,
  });
}

export const useSuperAdminDetailRaw = <T,>(
  resource: string,
  id: string | number,
  enabled = true,
) =>
  useQuery({
    queryKey: ["superadmin", resource, "detail", String(id)],
    queryFn: async () =>
      (await api.get(superadminEndpoint(resource, String(id)))).data as unknown,
    enabled: enabled && Boolean(id),
    select: (payload) => unwrapData<T | null>(payload) ?? null,
  });

export function useSuperAdminRefresh() {
  const queryClient = useQueryClient();
  return useCallback(
    (resources: string | string[]) => {
      for (const resource of Array.isArray(resources) ? resources : [resources]) {
        void queryClient.invalidateQueries({ queryKey: ["superadmin", resource] });
      }
    },
    [queryClient],
  );
}

export function useSuperAdminSingleton<T>(resource: string, params?: ListParams, enabled = true) {
  return useQuery({
    queryKey: ["superadmin", resource, params ?? {}],
    queryFn: async () =>
      unwrapData<T | null>((await api.get(superadminEndpoint(resource), { params })).data) ?? null,
    enabled,
  });
}
