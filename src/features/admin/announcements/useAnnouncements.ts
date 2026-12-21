import { useCallback, useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAdminAccess } from "@/components/admin/AdminAccessProvider";
import api from "@/lib/api";
import { unwrapList } from "@/lib/apiEnvelope";
import { useAuthMeQuery } from "@/lib/auth-queries";
import type { Announcement } from "./types";

const POLL_INTERVAL_MS = 20_000;
const ANNOUNCEMENTS_QUERY_KEY = "admin-announcements";
const READ_IDS_QUERY_KEY = "admin-announcement-read-ids";
const EMPTY_ANNOUNCEMENTS: Announcement[] = [];

type AnnouncementId = Announcement["id"];
type UserId = string | number | null;

function getReadIdsStorageKey(tenantId: string | null, userId: UserId): string {
  const userPart = userId === null ? "" : String(userId);
  return `${READ_IDS_QUERY_KEY}:${tenantId ?? ""}:${userPart}`;
}

function readStoredIds(storageKey: string): string[] {
  if (storageKey.endsWith(":")) return [];
  if (typeof window === "undefined") {
    return [];
  }

  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) {
      return [];
    }

    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }

    return parsed.filter((value): value is string => typeof value === "string");
  } catch {
    return [];
  }
}

function writeStoredIds(storageKey: string, ids: string[]): void {
  if (storageKey.endsWith(":")) return;
  if (typeof window === "undefined") {
    return;
  }

  try {
    window.localStorage.setItem(storageKey, JSON.stringify(ids));
  } catch {
    return;
  }
}

export function useAnnouncements(poll = false) {
  const { tenantId } = useAdminAccess();
  const authMeQuery = useAuthMeQuery();
  const rawUserId = authMeQuery.data?.data?.id;
  const userId: UserId = typeof rawUserId === "string" || typeof rawUserId === "number" ? rawUserId : null;
  const queryClient = useQueryClient();
  const hasTenant = Boolean(tenantId);

  const readIdsStorageKey = useMemo(() => getReadIdsStorageKey(tenantId, userId), [tenantId, userId]);
  const readIdsQueryKey = useMemo(() => [READ_IDS_QUERY_KEY, tenantId, userId] as const, [tenantId, userId]);

  const announcementsQuery = useQuery({
    queryKey: [ANNOUNCEMENTS_QUERY_KEY, tenantId, userId],
    queryFn: async ({ signal }) => {
      if (!tenantId) {
        throw new Error("Tenant is required to load announcements.");
      }

      const response = await api.get<unknown>("/admin/announcements", {
        headers: { "X-Tenant-Id": tenantId },
        signal,
      });

      return unwrapList<Announcement>(response.data);
    },
    enabled: hasTenant,
    refetchInterval: poll ? POLL_INTERVAL_MS : false,
  });

  const readIdsQuery = useQuery({
    queryKey: readIdsQueryKey,
    queryFn: () => readStoredIds(readIdsStorageKey),
    enabled: hasTenant,
    staleTime: Infinity,
    gcTime: Infinity,
  });

  const isRead = useCallback(
    (id: AnnouncementId) => {
      const readIds = readIdsQuery.data ?? [];
      return readIds.includes(String(id));
    },
    [readIdsQuery.data],
  );

  const markRead = useCallback(
    (id: AnnouncementId) => {
      if (!tenantId) {
        return;
      }

      const idText = String(id);
      const current = queryClient.getQueryData<string[]>(readIdsQueryKey) ?? readStoredIds(readIdsStorageKey);

      if (current.includes(idText)) {
        return;
      }

      const next = [...current, idText];
      writeStoredIds(readIdsStorageKey, next);
      queryClient.setQueryData<string[]>(readIdsQueryKey, next);
    },
    [queryClient, readIdsQueryKey, readIdsStorageKey, tenantId],
  );

  return {
    announcements: announcementsQuery.data ?? EMPTY_ANNOUNCEMENTS,
    isPending: announcementsQuery.isPending,
    isError: announcementsQuery.isError,
    isFetching: announcementsQuery.isFetching,
    refetch: announcementsQuery.refetch,
    isRead,
    markRead,
  };
}

export default useAnnouncements;
