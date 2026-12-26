"use client";

import { useCallback } from "react";
import { useQueryClient } from "@tanstack/react-query";

export const useAdminInvalidate = () => {
  const queryClient = useQueryClient();
  return useCallback(
    (resources: string | string[], storefront = false) => {
      const changed = Array.isArray(resources) ? resources : [resources];
      for (const resource of changed) {
        void queryClient.invalidateQueries({ queryKey: ["admin", resource] });
      }
      if (changed.some(resource => ["products", "media", "categories", "staff", "staff/invitations"].includes(resource))) {
        void queryClient.invalidateQueries({ queryKey: ["admin", "subscription-entitlements"] });
      }
      if (storefront) {
        void queryClient.invalidateQueries({ queryKey: ["products"] });
        void queryClient.invalidateQueries({ queryKey: ["categories"] });
      }
    },
    [queryClient],
  );
};
