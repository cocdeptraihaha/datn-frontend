"use client";

import { useSyncExternalStore } from "react";

const subscribe = (onChange: () => void) => {
  window.addEventListener("storage", onChange);
  return () => window.removeEventListener("storage", onChange);
};

const getSnapshot = () =>
  typeof window === "undefined" ? null : localStorage.getItem("access_token");

const getServerSnapshot = () => null;

export const useAccessToken = () => useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
