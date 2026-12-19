"use client";

import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import api from "@/lib/api";
import { unwrapData } from "@/lib/apiEnvelope";
import { queryKeys } from "@/lib/query-keys";
import { useAccessToken } from "@/lib/useAccessToken";

export function useCreateStoreSubscription() {
  const router = useRouter();
  const token = useAccessToken();

  const subscriptionQuery = useQuery({
    queryKey: queryKeys.subscriptionState,
    queryFn: async () =>
      unwrapData<{ can_create_store?: boolean }>((await api.get("/subscription")).data),
    enabled: Boolean(token),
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
    if (subscriptionQuery.data?.can_create_store === false) {
      toast.info("Vui lòng chọn gói cước trước khi tạo cửa hàng.");
      router.replace("/subscription");
    }
  }, [subscriptionQuery.data, router]);

  useEffect(() => {
    if (!subscriptionQuery.isError) return;
    const status = (subscriptionQuery.error as { response?: { status?: number } }).response?.status;
    if (status !== 401) return;
    localStorage.removeItem("access_token");
    toast.error("Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.");
    router.replace("/auth/login");
  }, [subscriptionQuery.isError, subscriptionQuery.error, router]);

  return { token, checking };
}
