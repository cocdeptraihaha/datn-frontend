"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { TENANT_ID_KEY } from "@/lib/api";
import { adminRows, useAdminInvalidate, type ListParams } from "@/lib/queries";

type AdminRow = { id: number };
type ListEdit<Row> = (rows: Row[], params: ListParams) => Row[];
type PendingEdit<Row> = { id: number; edit: ListEdit<Row> };
type ListResponse<Row> = Row[] | { data: Row[] };

let nextTemporaryId = -1;
export const temporaryAdminId = () => nextTemporaryId--;

const currentTenant = () => {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(TENANT_ID_KEY);
  } catch {
    return null;
  }
};

const pendingKey = (resource: string, tenant = currentTenant()) =>
  ["admin-list-edits", tenant, resource] as const;

export function useOptimisticAdminRows<Row extends AdminRow>(
  resource: string,
  data: unknown,
  params: ListParams = {},
) {
  const { data: pending } = useQuery<PendingEdit<Row>[]>({
    queryKey: pendingKey(resource),
    queryFn: () => [],
    initialData: [],
    enabled: false,
  });
  const rows = pending.reduce((rows, change) => change.edit(rows, params), adminRows<Row>(data));

  return { rows, isPending: (id: number) => pending.some((change) => change.id === id) };
}

export function useAdminListMutation<Row extends AdminRow>(resource: string, storefront = false) {
  const queryClient = useQueryClient();
  const invalidateAdmin = useAdminInvalidate();

  return async function mutate<Result>(
    id: number,
    preview: ListEdit<Row>,
    request: () => Promise<Result>,
    reconcile?: (response: Result) => ListEdit<Row> | undefined,
  ) {
    const tenant = currentTenant();
    const key = pendingKey(resource, tenant);
    if ((queryClient.getQueryData<PendingEdit<Row>[]>(key) ?? []).some((change) => change.id === id)) {
      throw new Error("Thay đổi này đang được xử lý");
    }

    // Project pending edits over server data. Removing one edit on failure
    // leaves other requests and any newer server reads intact. Append with a
    // functional update so two writes started close together cannot clobber
    // each other's preview.
    queryClient.setQueryData<PendingEdit<Row>[]>(key, (edits) => [
      ...(edits ?? []),
      { id, edit: preview },
    ]);
    try {
      const result = await request();
      if (currentTenant() !== tenant) return result;
      const confirmed = reconcile ? reconcile(result) : preview;
      if (confirmed) {
        const listQueries = {
          queryKey: ["admin", resource],
          predicate: ({ queryKey }: { queryKey: readonly unknown[] }) =>
            queryKey.length === 3 && typeof queryKey[2] === "object" && queryKey[2] !== null,
        };
        await queryClient.cancelQueries(listQueries);
        if (currentTenant() !== tenant) return result;
        for (const [listKey] of queryClient.getQueriesData<ListResponse<Row>>(listQueries)) {
          queryClient.setQueryData<ListResponse<Row>>(listKey, (data) => {
            if (!data) return data;
            const params = listKey[2] as ListParams;
            const rows = confirmed(adminRows<Row>(data), params);
            return Array.isArray(data) ? rows : { ...data, data: rows };
          });
        }
      }
      return result;
    } finally {
      queryClient.setQueryData<PendingEdit<Row>[]>(key, (edits) =>
        edits?.filter((change) => change.id !== id),
      );
      if (currentTenant() === tenant) invalidateAdmin(resource, storefront);
    }
  };
}

type Matches<Row> = (row: Row, params: ListParams) => boolean;

export function insertAdminRow<Row extends AdminRow>(row: Row, matches?: Matches<Row>): ListEdit<Row> {
  return (rows, params) => {
    if (Number(params.page ?? 1) !== 1 || (matches && !matches(row, params))) return rows;
    return [row, ...rows.filter((current) => current.id !== row.id)];
  };
}

export function updateAdminRow<Row extends AdminRow>(
  id: number,
  update: (row: Row) => Row,
  matches?: Matches<Row>,
): ListEdit<Row> {
  return (rows, params) =>
    rows.flatMap((row) => {
      if (row.id !== id) return [row];
      const updated = update(row);
      return !matches || matches(updated, params) ? [updated] : [];
    });
}

export function removeAdminRow<Row extends AdminRow>(id: number): ListEdit<Row> {
  return (rows) => rows.filter((row) => row.id !== id);
}
