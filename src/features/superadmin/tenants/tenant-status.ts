"use client";

import { useMemo } from "react";
import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import api from "@/lib/api";
import { unwrapData } from "@/lib/apiEnvelope";
import { adminPageInfo, adminRows } from "@/lib/query-results";
import { queryKeys, type ListParams } from "@/lib/query-keys";
import { superadminEndpoint } from "@/lib/superadmin/contract";
import type { TenantItem } from "./types";

export type TenantStatus = "active" | "suspended";

const TENANTS_QUERY_KEY = ["superadmin", "tenants"] as const;

const isTenantListQuery = (queryKey: readonly unknown[]) =>
  queryKey.length === 3 &&
  queryKey[0] === "superadmin" &&
  queryKey[1] === "tenants" &&
  typeof queryKey[2] === "object" &&
  queryKey[2] !== null;

const listRows = (payload: unknown): TenantItem[] | null => {
  if (Array.isArray(payload)) return payload as TenantItem[];
  if (!payload || typeof payload !== "object") return null;
  const data = (payload as { data?: unknown }).data;
  return Array.isArray(data) ? (data as TenantItem[]) : null;
};

const rowTimestamp = (value?: string | null) => {
  if (!value) return null;
  const parsed = Date.parse(value);
  return Number.isNaN(parsed) ? null : parsed;
};

export const reconcileTenantListPayload = <T,>(oldData: T | undefined, newData: T): T => {
  const previousRows = listRows(oldData);
  const nextRows = listRows(newData);
  if (!previousRows || !nextRows) return newData;
  const previousById = new Map(previousRows.map((row) => [String(row.id), row]));
  let changed = false;
  const merged = nextRows.map((incoming) => {
    const previous = previousById.get(String(incoming.id));
    if (!previous || previous.status === incoming.status) return incoming;
    const previousAt = rowTimestamp(previous.updated_at);
    const incomingAt = rowTimestamp(incoming.updated_at);
    if (previousAt === null || incomingAt === null || incomingAt >= previousAt) return incoming;
    changed = true;
    return { ...incoming, status: previous.status, updated_at: previous.updated_at };
  });
  if (!changed) return newData;
  if (Array.isArray(newData)) return merged as T;
  return { ...(newData as object), data: merged } as T;
};

const patchTenantRows = (
  rows: TenantItem[],
  tenantId: string | number,
  nextStatus: TenantStatus,
  updated?: TenantItem | null,
): TenantItem[] => {
  const targetId = String(tenantId);
  let changed = false;
  const nextRows = rows.map((row) => {
    if (String(row.id) !== targetId) return row;
    const status = typeof updated?.status === "string" && updated.status ? updated.status : nextStatus;
    const updatedAt = updated?.updated_at ?? row.updated_at;
    if (row.status === status && row.updated_at === updatedAt) return row;
    changed = true;
    return { ...row, status, updated_at: updatedAt };
  });
  return changed ? nextRows : rows;
};

const patchTenantListPayload = (
  current: unknown,
  tenantId: string | number,
  nextStatus: TenantStatus,
  updated?: TenantItem | null,
) => {
  const rows = listRows(current);
  if (!rows) return current;
  const next = patchTenantRows(rows, tenantId, nextStatus, updated);
  if (next === rows) return current;
  if (Array.isArray(current)) return next;
  return { ...(current as object), data: next };
};

export const patchTenantListCache = (
  queryClient: QueryClient,
  tenantId: string | number,
  nextStatus: TenantStatus,
  updated?: TenantItem | null,
) => {
  queryClient.setQueriesData(
    { queryKey: TENANTS_QUERY_KEY, predicate: ({ queryKey }) => isTenantListQuery(queryKey) },
    (current) => patchTenantListPayload(current, tenantId, nextStatus, updated),
  );
};

export function useTenantList(params?: ListParams, enabled = true) {
  const query = useQuery({
    queryKey: queryKeys.superadminList("tenants", params),
    queryFn: async () => (await api.get(superadminEndpoint("tenants"), { params })).data,
    enabled,
    structuralSharing: reconcileTenantListPayload,
  });
  return useMemo(
    () => ({
      ...query,
      rows: adminRows<TenantItem>(query.data),
      pageInfo: adminPageInfo(query.data),
      refetch: () => query.refetch(),
    }),
    [query],
  );
}

export const useUpdateTenantStatus = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      tenantId,
      status,
      reason,
    }: {
      tenantId: string | number;
      status: TenantStatus;
      reason?: string;
    }) => {
      const response = await api.put(superadminEndpoint("tenants", tenantId) + "/status", {
        status,
        reason: reason?.trim() || undefined,
      });
      return {
        tenantId,
        status,
        updated: unwrapData<TenantItem>(response.data) ?? null,
      };
    },
    onSuccess: async ({ tenantId, status, updated }) => {
      await queryClient.cancelQueries({
        queryKey: TENANTS_QUERY_KEY,
        predicate: ({ queryKey }) => isTenantListQuery(queryKey),
      });
      patchTenantListCache(queryClient, tenantId, status, updated);
      void queryClient.invalidateQueries({
        queryKey: TENANTS_QUERY_KEY,
        predicate: ({ queryKey }) => isTenantListQuery(queryKey),
      });
    },
  });
};
