"use client";

import { useSyncExternalStore } from "react";
import { useQuery } from "@tanstack/react-query";
import api from "@/lib/api";
import { unwrapData } from "@/lib/apiEnvelope";
import type { HealthSnapshotFeed } from "./types";

const endpoint = "/superadmin/system-health/snapshots";

function observeVisibility(notify: () => void) {
  document.addEventListener("visibilitychange", notify);
  return () => document.removeEventListener("visibilitychange", notify);
}

export function useHealthSnapshots(canView: boolean) {
  const visible = useSyncExternalStore(
    observeVisibility,
    () => document.visibilityState === "visible",
    () => false,
  );

  return useQuery({
    queryKey: ["superadmin", "system-health", "snapshots"],
    queryFn: async ({ signal }) => unwrapData<HealthSnapshotFeed>((await api.get(endpoint, { signal })).data),
    enabled: canView && visible,
    refetchInterval: 60_000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: false,
    retry: false,
  });
}
