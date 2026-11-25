"use client";

import { useEffect } from "react";

/**
 * Applies `.dark` on client navigation into the app shell; the pre-paint
 * script in the root layout covers full page loads. React 19 never executes a
 * `<script>` rendered on the client, so this uses an effect instead.
 */
export function AppThemeSync() {
  useEffect(() => {
    const root = document.documentElement;
    if (window.matchMedia("(prefers-color-scheme: dark)").matches) {
      root.classList.add("dark");
    }
    return () => root.classList.remove("dark");
  }, []);

  return null;
}
