"use client";

import { useSyncExternalStore } from "react";

const subscribe = (onChange: () => void) => {
  window.addEventListener("storage", onChange);
  return () => window.removeEventListener("storage", onChange);
};

const getSnapshot = () =>
  typeof window === "undefined" ? null : localStorage.getItem("access_token");

const getServerSnapshot = () => null;

/**
 * Reads the merchant access token without setState-in-effect; server snapshot
 * is null so hydration stays consistent.
 */
export const useAccessToken = () => useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
