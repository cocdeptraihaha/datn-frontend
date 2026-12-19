"use client";

import { useCallback } from "react";
import { useQueryClient } from "@tanstack/react-query";

export { useSuperadminListQuery } from "@/lib/superadmin-queries";

export const useSuperadminInvalidate = () => {
  const queryClient = useQueryClient();
  return useCallback(
    (resource: string) => {
      void queryClient.invalidateQueries({ queryKey: ["superadmin", resource] });
    },
    [queryClient],
  );
};
