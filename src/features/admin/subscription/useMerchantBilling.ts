"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import api from "@/lib/api";
import { unwrapData, unwrapList, unwrapMeta } from "@/lib/apiEnvelope";
import type {
  MerchantInvoice,
  MerchantPlan,
} from "@/components/admin/MerchantBillingCards";
import {
  PAGE_SIZE,
  readApiError,
  type SubscriptionPayload,
} from "./subscription-utils";

export default function useMerchantBilling(tenantId: string) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);
  const [selectedPlanId, setSelectedPlanId] = useState("");
  const [createError, setCreateError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const creatingRef = useRef(false);

  const tenantHeaders = { "X-Tenant-Id": tenantId };

  const plansQuery = useQuery({
    queryKey: ["admin", "subscription", tenantId, "plans"],
    queryFn: async () =>
      unwrapList<MerchantPlan>(
        (await api.get("/subscription/plans", { headers: tenantHeaders })).data,
      ),
    staleTime: 5 * 60 * 1000,
  });

  const subscriptionQuery = useQuery({
    queryKey: ["admin", "subscription", tenantId, "current"],
    queryFn: async () =>
      unwrapData<SubscriptionPayload | null>(
        (
          await api.get("/admin/subscription", { headers: tenantHeaders })
        ).data,
      ) ?? null,
  });

  const invoicesQuery = useQuery({
    queryKey: [
      "admin",
      "subscription",
      tenantId,
      "invoices",
      { statusFilter, page },
    ],
    queryFn: async () => {
      const params: Record<string, string | number> = {
        tenant_id: tenantId,
        page,
        per_page: PAGE_SIZE,
      };
      if (statusFilter) params.status = statusFilter;
      return (
        await api.get("/subscription/invoices", {
          params,
          headers: tenantHeaders,
        })
      ).data;
    },
  });

  const plans = plansQuery.data ?? [];
  const invoices = unwrapList<MerchantInvoice>(invoicesQuery.data);
  const meta = unwrapMeta(invoicesQuery.data);
  const pageInfo = {
    page: typeof meta.current_page === "number" ? meta.current_page : page,
    lastPage: typeof meta.last_page === "number" ? meta.last_page : 1,
    total:
      typeof meta.total === "number" ? meta.total : invoices.length,
  };

  const refreshAll = async () => {
    await Promise.all([
      subscriptionQuery.refetch(),
      invoicesQuery.refetch(),
    ]);
  };

  const submitInvoice = async () => {
    if (creating || creatingRef.current) return;
    if (!selectedPlanId) {
      setCreateError("Vui lòng chọn gói cước để tạo hóa đơn.");
      return;
    }
    creatingRef.current = true;
    setCreating(true);
    setCreateError(null);
    try {
      const response = await api.post(
        "/subscription/invoices",
        { tenant_id: tenantId, plan_id: Number(selectedPlanId) },
        { headers: tenantHeaders },
      );
      const created = unwrapData<MerchantInvoice | null>(response.data);
      toast.success("Đã tạo hóa đơn chờ thanh toán (sandbox).");
      setSelectedPlanId("");
      setStatusFilter("");
      setPage(1);
      void queryClient.invalidateQueries({
        queryKey: ["admin", "subscription", tenantId, "invoices"],
      });
      if (created?.id !== undefined && created?.id !== null) {
        router.push(`/admin/subscription/invoices/${created.id}`);
      } else {
        await invoicesQuery.refetch();
      }
    } catch (error: unknown) {
      const info = readApiError(error, "Không thể tạo hóa đơn.");
      const fieldError = info.fieldErrors.plan_id;
      const firstError = Array.isArray(fieldError)
        ? fieldError[0]
        : fieldError;
      if (firstError) {
        setCreateError(firstError);
      } else {
        setCreateError(info.message);
      }
      toast.error(info.message);
    } finally {
      creatingRef.current = false;
      setCreating(false);
    }
  };

  const currentStatus =
    subscriptionQuery.data?.status ||
    subscriptionQuery.data?.subscription?.status ||
    "none";
  const currentSubscription = subscriptionQuery.data?.subscription ?? null;
  const currentPlan = currentSubscription?.plan ?? null;

  return {
    statusFilter,
    setStatusFilter,
    page,
    setPage,
    selectedPlanId,
    setSelectedPlanId,
    createError,
    setCreateError,
    creating,
    plans,
    invoices,
    pageInfo,
    refreshAll,
    submitInvoice,
    currentStatus,
    currentSubscription,
    currentPlan,
    plansPending: plansQuery.isPending,
    plansError: plansQuery.isError,
    refetchPlans: plansQuery.refetch,
    subscriptionPending: subscriptionQuery.isPending,
    subscriptionError: subscriptionQuery.isError,
    subscriptionFetching: subscriptionQuery.isFetching,
    refetchSubscription: subscriptionQuery.refetch,
    invoicesPending: invoicesQuery.isPending,
    invoicesError: invoicesQuery.isError,
    invoicesFetching: invoicesQuery.isFetching,
    invoicesErrorMessage: invoicesQuery.isError
      ? readApiError(invoicesQuery.error, "Không thể tải hóa đơn.").message
      : null,
    refetchInvoices: invoicesQuery.refetch,
    isRefreshing:
      subscriptionQuery.isFetching || invoicesQuery.isFetching,
  };
}
