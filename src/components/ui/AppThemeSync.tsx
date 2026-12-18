"use client";

import { useEffect } from "react";
import { applyAppTheme, resolveAppTheme } from "@/components/ui/app-theme";

export function AppThemeSync() {
  useEffect(() => {
    applyAppTheme(resolveAppTheme());

    return () => {
      document.documentElement.removeAttribute("data-app-theme");
    };
  }, []);

  return null;
}
