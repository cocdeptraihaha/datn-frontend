"use client";

import { useCallback, useMemo, useState, useSyncExternalStore } from "react";

import { readExplicitUrlDateRange, vietnamTodayIso, vietnamTomorrowIso } from "@/lib/date-utils";

const subscribeLocation = (onChange: () => void) => {
  if (typeof window === "undefined") return () => {};
  window.addEventListener("popstate", onChange);
  return () => window.removeEventListener("popstate", onChange);
};

const getLocationSearch = () =>
  typeof window !== "undefined" ? window.location.search : "";

const getServerLocationSearch = () => "";

export function useDateRangeFilter(options?: { defaultTo?: "today" | "tomorrow" }) {
  const search = useSyncExternalStore(
    subscribeLocation,
    getLocationSearch,
    getServerLocationSearch,
  );
  const urlRange = useMemo(() => readExplicitUrlDateRange(search), [search]);
  const [defaults] = useState(() => {
    const now = new Date();
    const today = vietnamTodayIso(now);
    return {
      from: today,
      to: options?.defaultTo === "today" ? today : vietnamTomorrowIso(now),
    };
  });
  const [editedFrom, setEditedFromState] = useState<string | null>(null);
  const [editedTo, setEditedToState] = useState<string | null>(null);

  const from = editedFrom ?? urlRange.from ?? defaults.from;
  const to = editedTo ?? urlRange.to ?? defaults.to;

  const setFrom = useCallback((value: string) => {
    setEditedFromState(value);
  }, []);

  const setTo = useCallback((value: string) => {
    setEditedToState(value);
  }, []);

  const setRange = useCallback((range: { from: string; to: string }) => {
    setEditedFromState(range.from);
    setEditedToState(range.to);
  }, []);

  const resetRange = useCallback(() => {
    setEditedFromState("");
    setEditedToState("");
  }, []);

  return {
    from,
    to,
    setFrom,
    setTo,
    setRange,
    resetRange,
    hasExplicitUrlRange: urlRange.hasAny,
  };
}
