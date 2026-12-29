"use client";

import { useCallback, useEffect, useRef } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import api from "@/lib/api";
import { unwrapData } from "@/lib/apiEnvelope";
import { queryKeys } from "@/lib/query-keys";
import { useAccessToken } from "@/lib/useAccessToken";

type SubscriptionAccessState = {
  status?: string;
  can_create_store?: boolean;
  can_provision_new_store?: boolean;
  trial_available?: boolean;
  can_create_unpaid_store?: boolean;
  pending_store?: { id: string; name: string; url: string } | null;
};

const hasStoreAccess = (state: SubscriptionAccessState | null | undefined): boolean =>
  state?.can_provision_new_store ?? state?.can_create_store === true;

const canStartTrial = (state: SubscriptionAccessState | null | undefined): boolean =>
  state?.trial_available === true && state?.status !== "expired";

const TRIAL_UNAVAILABLE_MESSAGE =
  "Tài khoản đã sử dụng gói dùng thử hoặc chưa có gói cước hiệu lực.";

export function useCreateStoreSubscription() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const token = useAccessToken();
  const accessEnsuredRef = useRef(false);
  const ensureInFlightRef = useRef<Promise<boolean> | null>(null);

  const subscriptionQuery = useQuery({
    queryKey: queryKeys.subscriptionState,
    queryFn: async () =>
      unwrapData<SubscriptionAccessState>((await api.get("/subscription")).data) ?? {},
    enabled: Boolean(token),
    refetchOnMount: "always",
  });
  const checking = !token || subscriptionQuery.isLoading;

  useEffect(() => {
    if (token) return;
    const storedToken =
      typeof window !== "undefined" ? window.localStorage.getItem("access_token") : null;
    if (storedToken) return;
    toast.error("Vui lòng đăng nhập trước");
    router.replace("/auth/login");
  }, [token, router]);

  useEffect(() => {
    if (accessEnsuredRef.current) return;
    const state = subscriptionQuery.data;
    if (!state) return;
    if (hasStoreAccess(state) || canStartTrial(state) || state.can_create_unpaid_store || state.pending_store) return;
    toast.info("Vui lòng chọn gói cước trước khi tạo cửa hàng.");
    router.replace("/subscription");
  }, [subscriptionQuery.data, router]);

  useEffect(() => {
    if (!subscriptionQuery.isError) return;
    const status = (subscriptionQuery.error as { response?: { status?: number } }).response?.status;
    if (status !== 401) return;
    localStorage.removeItem("access_token");
    toast.error("Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.");
    router.replace("/auth/login");
  }, [subscriptionQuery.isError, subscriptionQuery.error, router]);

  const readSubscriptionState = useCallback(async (): Promise<SubscriptionAccessState> => {
    const state =
      unwrapData<SubscriptionAccessState | undefined>((await api.get("/subscription")).data) ?? {};
    queryClient.setQueryData(queryKeys.subscriptionState, state);
    return state;
  }, [queryClient]);

  const ensureStoreAccess = useCallback((): Promise<boolean> => {
    if (ensureInFlightRef.current) return ensureInFlightRef.current;

    const run = async (): Promise<boolean> => {
      const cached = queryClient.getQueryData<SubscriptionAccessState>(
        queryKeys.subscriptionState,
      );
      const current = cached ?? (await readSubscriptionState());

      if (hasStoreAccess(current)) {
        accessEnsuredRef.current = true;
        return false;
      }

      if (current.can_create_unpaid_store && !current.pending_store) {
        accessEnsuredRef.current = true;
        return true;
      }

      if (!canStartTrial(current)) {
        throw new Error(TRIAL_UNAVAILABLE_MESSAGE);
      }

      try {
        const response = await api.post("/subscription/trial");
        const meta = (response.data as { meta?: SubscriptionAccessState } | undefined)?.meta;
        let nextState: SubscriptionAccessState;

        if (meta && typeof meta.can_create_store === "boolean") {
          nextState = meta;
          queryClient.setQueryData(queryKeys.subscriptionState, nextState);
        } else {
          nextState = await readSubscriptionState();
        }

        if (!hasStoreAccess(nextState)) {
          throw new Error(TRIAL_UNAVAILABLE_MESSAGE);
        }
      } catch (error) {
        let refreshed: SubscriptionAccessState | null = null;
        try {
          refreshed = await readSubscriptionState();
        } catch {
          refreshed = null;
        }
        if (hasStoreAccess(refreshed)) {
          accessEnsuredRef.current = true;
          return false;
        }
        throw error;
      }

      accessEnsuredRef.current = true;
      return false;
    };

    const pending = run().finally(() => {
      ensureInFlightRef.current = null;
    });
    ensureInFlightRef.current = pending;
    return pending;
  }, [queryClient, readSubscriptionState]);

  return { token, checking, ensureStoreAccess, pendingStore: subscriptionQuery.data?.pending_store };
}
