"use client";

import { useCallback } from "react";
import { useQueryClient } from "@tanstack/react-query";

export const useAdminInvalidate = () => {
  const queryClient = useQueryClient();
  return useCallback(
    (resources: string | string[], storefront = false) => {
      for (const resource of Array.isArray(resources) ? resources : [resources]) {
        void queryClient.invalidateQueries({ queryKey: ["admin", resource] });
      }
      if (storefront) {
        void queryClient.invalidateQueries({ queryKey: ["products"] });
        void queryClient.invalidateQueries({ queryKey: ["categories"] });
      }
    },
    [queryClient],
  );
};
