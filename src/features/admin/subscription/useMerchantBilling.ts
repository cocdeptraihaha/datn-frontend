"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import api from "@/lib/api";
import { unwrapData, unwrapList, unwrapMeta } from "@/lib/apiEnvelope";
import type { MerchantInvoice } from "@/components/admin/MerchantBillingCards";
import {
  DEFAULT_INVOICE_STATUS_FILTER,
  PAGE_SIZE,
  isPaidPlan,
  isRenewableSubscriptionStatus,
  readApiError,
  type SubscriptionPayload,
} from "./subscription-utils";

export default function useMerchantBilling(tenantId: string) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState(
    DEFAULT_INVOICE_STATUS_FILTER,
  );
  const [page, setPage] = useState(1);
  const [renewError, setRenewError] = useState<string | null>(null);
  const [renewPending, setRenewPending] = useState(false);
  const renewPendingRef = useRef(false);
  const [reminderError, setReminderError] = useState<string | null>(null);
  const [reminderPending, setReminderPending] = useState(false);
  const reminderPendingRef = useRef(false);

  const tenantHeaders = { "X-Tenant-Id": tenantId };
  const subscriptionQueryKey = [
    "admin",
    "subscription",
    tenantId,
    "current",
  ] as const;

  const subscriptionQuery = useQuery({
    queryKey: subscriptionQueryKey,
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

  const invoices = unwrapList<MerchantInvoice>(invoicesQuery.data);
  const meta = unwrapMeta(invoicesQuery.data);
  const pageInfo = {
    page: typeof meta.current_page === "number" ? meta.current_page : page,
    lastPage: typeof meta.last_page === "number" ? meta.last_page : 1,
    total:
      typeof meta.total === "number" ? meta.total : invoices.length,
  };

  if (invoicesQuery.data && typeof meta.last_page === "number") {
    const lastPage = Math.max(1, meta.last_page);
    if (page > lastPage) setPage(lastPage);
  }

  const refreshAll = async () => {
    await Promise.all([
      subscriptionQuery.refetch(),
      invoicesQuery.refetch(),
    ]);
  };

  const renewInvoice = async () => {
    if (renewPendingRef.current) return;
    const current = subscriptionQuery.data;
    const subscription = current?.subscription ?? null;
    const plan = subscription?.plan ?? null;
    const status = current?.status || subscription?.status || "none";
    if (
      !subscription?.id ||
      !plan?.id ||
      !isRenewableSubscriptionStatus(status) ||
      !isPaidPlan(plan)
    ) {
      const message =
        "Không xác định được gói cước trả phí đang hoạt động để gia hạn.";
      console.error(message);
      setRenewError(message);
      return;
    }
    renewPendingRef.current = true;
    setRenewPending(true);
    setRenewError(null);
    try {
      const response = await api.post(
        "/subscription/invoices",
        {
          tenant_id: tenantId,
          plan_id: Number(plan.id),
          renewal_subscription_id: Number(subscription.id),
        },
        { headers: tenantHeaders },
      );
      const invoice = unwrapData<MerchantInvoice | null>(response.data);
      if (
        (response.status === 200 || response.status === 201) &&
        invoice?.id !== undefined &&
        invoice?.id !== null
      ) {
        toast.success("Đã mở hóa đơn gia hạn.");
        void queryClient.invalidateQueries({
          queryKey: ["admin", "subscription", tenantId, "invoices"],
        });
        router.push(`/admin/subscription/invoices/${invoice.id}`);
      } else {
        const message = "Không xác định được hóa đơn gia hạn vừa tạo.";
        console.error(message);
        setRenewError(message);
        toast.error(message);
        await invoicesQuery.refetch();
      }
    } catch (error: unknown) {
      const info = readApiError(error, "Không thể tạo hóa đơn gia hạn.");
      console.error(info.message);
      setRenewError(info.message);
      toast.error(info.message);
    } finally {
      renewPendingRef.current = false;
      setRenewPending(false);
    }
  };

  const updateRenewalReminders = async (enabled: boolean) => {
    if (reminderPendingRef.current) return;
    const subscriptionId = subscriptionQuery.data?.subscription?.id;
    if (subscriptionId === undefined || subscriptionId === null) {
      const message =
        "Không xác định được gói cước hiện tại để cập nhật nhắc nhở gia hạn.";
      console.error(message);
      setReminderError(message);
      return;
    }
    reminderPendingRef.current = true;
    setReminderPending(true);
    setReminderError(null);
    try {
      const response = await api.patch(
        "/admin/subscription/renewal-reminders",
        {
          subscription_id: Number(subscriptionId),
          renewal_reminders_enabled: enabled,
        },
        { headers: tenantHeaders },
      );
      const updated = unwrapData<SubscriptionPayload | null>(response.data);
      if (updated && typeof updated === "object") {
        queryClient.setQueryData(subscriptionQueryKey, updated);
      } else {
        await queryClient.invalidateQueries({
          queryKey: subscriptionQueryKey,
        });
      }
      toast.success(
        enabled ? "Đã bật nhắc nhở gia hạn." : "Đã tắt nhắc nhở gia hạn.",
      );
    } catch (error: unknown) {
      const info = readApiError(
        error,
        "Không thể cập nhật nhắc nhở gia hạn.",
      );
      console.error(info.message);
      setReminderError(info.message);
      toast.error(info.message);
    } finally {
      reminderPendingRef.current = false;
      setReminderPending(false);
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
    invoices,
    pageInfo,
    refreshAll,
    renewInvoice,
    renewPending,
    renewError,
    renewalRemindersEnabled:
      subscriptionQuery.data?.renewal_reminders_enabled === true,
    canManageRenewalReminders:
      subscriptionQuery.data?.can_manage_renewal_reminders === true,
    renewalReminder: subscriptionQuery.data?.renewal_reminder ?? null,
    renewalReminderPending: reminderPending,
    renewalReminderError: reminderError,
    updateRenewalReminders,
    currentStatus,
    currentSubscription,
    currentPlan,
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
