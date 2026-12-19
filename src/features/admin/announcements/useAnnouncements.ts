"use client";

import { useQuery } from "@tanstack/react-query";
import api from "@/lib/api";
import { unwrapList } from "@/lib/apiEnvelope";
import type { Announcement } from "./types";

export default function useAnnouncements() {
  const query = useQuery({
    queryKey: ["admin", "announcements"],
    queryFn: async () =>
      unwrapList<Announcement>((await api.get("/admin/announcements")).data),
  });

  return {
    announcements: query.data ?? [],
    isPending: query.isPending,
    isError: query.isError,
    isFetching: query.isFetching,
    refetch: query.refetch,
  };
}
