"use client";

import { useEffect } from "react";
import { applyAppTheme, resolveAppTheme } from "@/components/ui/app-theme";

/**
 * Client-side navigation does not re-run the root layout, so the attribute the
 * pre-paint script set has to be re-asserted (and removed again when leaving
 * the app shell). Full page loads are covered by the script in the root layout.
 */
export function AppThemeSync() {
  useEffect(() => {
    applyAppTheme(resolveAppTheme());

    return () => {
      document.documentElement.removeAttribute("data-app-theme");
    };
  }, []);

  return null;
}
