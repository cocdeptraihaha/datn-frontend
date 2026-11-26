"use client";

import { useEffect } from "react";

/**
 * The merchant admin uses a fixed light canvas (dark sidebar) on every device.
 * The root layout removes `.dark` on a hard load, but a client-side navigation
 * from an auth/superadmin screen can keep the class — clear it on mount so
 * leftover `dark:` variants never paint dark inputs on the light admin.
 */
export default function AdminThemeReset() {
  useEffect(() => {
    document.documentElement.classList.remove("dark");
  }, []);

  return null;
}
