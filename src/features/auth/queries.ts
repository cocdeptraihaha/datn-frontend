"use client";

import { useQuery } from "@tanstack/react-query";
import api from "@/lib/api";
import { queryKeys } from "@/lib/query-keys";

export const useAccessContextQuery = () =>
  useQuery({
    queryKey: queryKeys.accessContext,
    queryFn: async () => (await api.get("/admin/access-context")).data,
  });

export { useAuthMeQuery } from "@/lib/auth-queries";
