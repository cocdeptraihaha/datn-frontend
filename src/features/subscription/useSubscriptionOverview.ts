"use client";

import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import api from "@/lib/api";
import { unwrapData, unwrapList } from "@/lib/apiEnvelope";
import { queryKeys } from "@/lib/query-keys";
import { useAccessToken } from "@/lib/useAccessToken";
import { readApiErrorDetails } from "./api-error";
import type { Plan, SubscriptionState } from "./subscriptionTypes";

export function useSubscriptionOverview() {
  const router = useRouter();
  const accessToken = useAccessToken();
  const enabled = Boolean(accessToken);

  const plansQuery = useQuery({
    queryKey: queryKeys.subscriptionPlans,
    queryFn: async () =>
      unwrapList<Plan>((await api.get("/subscription/plans")).data),
    enabled,
    staleTime: 0,
    refetchOnMount: "always",
    refetchOnWindowFocus: true,
  });
  const stateQuery = useQuery({
    queryKey: queryKeys.subscriptionState,
    queryFn: async () =>
      unwrapData<SubscriptionState>((await api.get("/subscription")).data),
    enabled,
  });

  const plans = plansQuery.data ?? [];
  const state = stateQuery.data ?? null;
  const loading = !enabled || plansQuery.isLoading || stateQuery.isLoading;

  useEffect(() => {
    if (accessToken) return;
    if (typeof window !== "undefined" && localStorage.getItem("access_token")) return;
    router.replace("/auth/login");
  }, [accessToken, router]);

  const queryError = plansQuery.error ?? stateQuery.error;
  useEffect(() => {
    if (!queryError) return;

    const { status } = readApiErrorDetails(queryError);
    if (status === 401) {
      localStorage.removeItem("access_token");
      router.replace("/auth/login");
      return;
    }

    toast.error("Không thể tải thông tin gói cước. Vui lòng thử lại.");
  }, [queryError, router]);

  const plan = state?.plan ?? state?.trial_plan ?? plans[0] ?? null;
  const price = plan ? Number(plan.price) : 1;
  const trialDays = state?.trial_days ?? 7;
  const hasAccess = Boolean(state?.can_create_store);
  const trialAvailable = state?.trial_available ?? true;

  return {
    state,
    plans,
    plan,
    price,
    trialDays,
    hasAccess,
    trialAvailable,
    loading,
  };
}
