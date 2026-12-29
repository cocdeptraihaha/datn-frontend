"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import api from "@/lib/api";
import { unwrapData, unwrapList } from "@/lib/apiEnvelope";
import { writeRememberedTenant } from "@/lib/useStoreStatus";
import type {
  MerchantInvoice,
  MerchantPlan,
  MerchantSubscriptionRecord,
} from "@/components/admin/MerchantBillingCards";
import { readApiErrorDetails } from "@/features/subscription/api-error";
import { resetOnboardingMerchantCache } from "./resetOnboardingMerchantCache";

type TenantSubscriptionPayload = {
  subscription?: MerchantSubscriptionRecord | null;
  status?: string | null;
};

type ScopedMessage = { scope: string; message: string };

type PayingState = { scope: string; planId: number };

const INVOICE_ONBOARDING_QUERY = "onboarding=1";
const IDEMPOTENCY_KEY_MAX_LENGTH = 120;

export const storeInvoiceOnboardingPath = (invoiceId: string | number): string =>
  `/admin/subscription/invoices/${encodeURIComponent(String(invoiceId))}?${INVOICE_ONBOARDING_QUERY}`;

const isExpiredPendingInvoice = (invoice: MerchantInvoice): boolean => {
  if (!invoice.expires_at) return false;
  const expiresAt = Date.parse(invoice.expires_at);
  return Number.isFinite(expiresAt) && Date.now() >= expiresAt;
};

const matchesPendingInvoice = (
  invoice: MerchantInvoice,
  tenantId: string,
  planId: number,
): boolean => {
  if ((invoice.status || "").toLowerCase() !== "pending") return false;
  if (invoice.tenant_id !== tenantId) return false;
  if (Number(invoice.plan_id) !== planId) return false;
  return !isExpiredPendingInvoice(invoice);
};

const onboardingIdempotencyKey = (tenantId: string, planId: number): string =>
  `store-onboarding:${tenantId}:${planId}`.slice(0, IDEMPOTENCY_KEY_MAX_LENGTH);

const onboardingRetryKey = (
  tenantId: string,
  planId: number,
  invoiceId: string | number,
): string =>
  `store-onboarding-retry:${invoiceId}:${tenantId}:${planId}`.slice(
    0,
    IDEMPOTENCY_KEY_MAX_LENGTH,
  );

const STALE_INVOICE_MESSAGE =
  "Hoá đơn thanh toán đã hết hạn hoặc không còn hiệu lực. Vui lòng thử lại.";
const MISMATCH_INVOICE_MESSAGE =
  "Hoá đơn thanh toán không khớp với cửa hàng hoặc gói cước đã chọn.";
const COUPON_MISMATCH_MESSAGE = "Gói này đã có hoá đơn chờ thanh toán với mã giảm giá khác. Vui lòng chờ hoá đơn hết hạn hoặc mở lại bằng mã cũ.";
const normalizedCoupon = (coupon?: string | null): string => (coupon || "").trim().toUpperCase();
const ensureCoupon = (invoice: MerchantInvoice, coupon: string) => {
  if (normalizedCoupon(invoice.coupon_code) !== coupon) throw invoiceError(COUPON_MISMATCH_MESSAGE);
  return invoice;
};
const MISSING_INVOICE_MESSAGE =
  "Không thể xác định hoá đơn thanh toán. Vui lòng thử lại.";

const invoiceError = (message: string) => {
  const error = new Error(message) as Error & {
    response: { data: { message: string } };
  };
  error.response = { data: { message } };
  return error;
};

const hasInvoiceId = (
  invoice: MerchantInvoice | null | undefined,
): invoice is MerchantInvoice & { id: number } =>
  Boolean(invoice) && invoice?.id !== undefined && invoice?.id !== null;

const isStaleInvoice = (invoice: MerchantInvoice): boolean => {
  const status = (invoice.status || "").toLowerCase();
  if (status === "failed" || status === "expired" || status === "cancelled") return true;
  return status === "pending" && isExpiredPendingInvoice(invoice);
};

const matchesInvoiceScope = (
  invoice: MerchantInvoice,
  tenantId: string,
  planId: number,
): boolean =>
  invoice.tenant_id === tenantId && Number(invoice.plan_id) === planId;

const fetchRecentInvoices = async (tenantId: string, planId: number, onlyPending: boolean): Promise<MerchantInvoice[]> => {
  const response = await api.get("/subscription/invoices", {
    params: {
      tenant_id: tenantId,
      plan_id: planId,
      ...(onlyPending ? { status: "pending" } : {}),
      page: 1,
      per_page: 1,
    },
    headers: { "X-Tenant-Id": tenantId },
  });
  return unwrapList<MerchantInvoice>(response.data);
};

const createSubscriptionInvoice = async (
  tenantId: string,
  planId: number,
  idempotencyKey?: string,
  couponCode = "",
): Promise<MerchantInvoice | null> => {
  const body: Record<string, string | number> = {
    tenant_id: tenantId,
    plan_id: planId,
  };
  if (idempotencyKey) {
    body.idempotency_key = idempotencyKey;
  }
  if (couponCode) body.coupon_code = couponCode;
  const response = await api.post("/subscription/invoices", body, {
    headers: { "X-Tenant-Id": tenantId },
  });
  return unwrapData<MerchantInvoice | null>(response.data) ?? null;
};

const ensureOnboardingInvoice = async (
  tenantId: string,
  planId: number,
  couponCode = "",
): Promise<MerchantInvoice> => {
  const coupon = normalizedCoupon(couponCode);
  const pendingInvoices = await fetchRecentInvoices(tenantId, planId, true);
  const existing = pendingInvoices.find((invoice) =>
    matchesPendingInvoice(invoice, tenantId, planId),
  );
  if (existing) return ensureCoupon(existing, coupon);

  let invoice = await createSubscriptionInvoice(
    tenantId,
    planId,
    onboardingIdempotencyKey(tenantId, planId),
    coupon,
  );
  if (!hasInvoiceId(invoice)) {
    throw invoiceError(MISSING_INVOICE_MESSAGE);
  }
  if (!matchesInvoiceScope(invoice, tenantId, planId)) {
    throw invoiceError(MISMATCH_INVOICE_MESSAGE);
  }
  if (isStaleInvoice(invoice)) {
    // The original idempotency key always replays the first invoice. After
    // multiple expiries, derive the next key from the latest scoped attempt.
    const [latest] = await fetchRecentInvoices(tenantId, planId, false);
    if (latest && (!hasInvoiceId(latest) || !matchesInvoiceScope(latest, tenantId, planId))) {
      throw invoiceError(MISMATCH_INVOICE_MESSAGE);
    }
    if (latest && (matchesPendingInvoice(latest, tenantId, planId) || latest.status === "paid")) {
      return ensureCoupon(latest, coupon);
    }
    const retry = await createSubscriptionInvoice(
      tenantId,
      planId,
      onboardingRetryKey(tenantId, planId, latest?.id ?? invoice.id),
      coupon,
    );
    if (!hasInvoiceId(retry)) {
      throw invoiceError(MISSING_INVOICE_MESSAGE);
    }
    if (!matchesInvoiceScope(retry, tenantId, planId)) {
      throw invoiceError(MISMATCH_INVOICE_MESSAGE);
    }
    if (isStaleInvoice(retry)) {
      throw invoiceError(STALE_INVOICE_MESSAGE);
    }
    invoice = retry;
  }
  return ensureCoupon(invoice, coupon);
};

export default function useStorePlanStep(tenantId: string) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const scope = tenantId;
  const activeScopeRef = useRef(scope);
  const inFlightRef = useRef<string | null>(null);
  const [payingState, setPayingState] = useState<PayingState | null>(null);
  const [errorState, setErrorState] = useState<ScopedMessage | null>(null);

  useEffect(() => {
    activeScopeRef.current = scope;
    inFlightRef.current = null;
    if (tenantId) {
      writeRememberedTenant(tenantId);
    }
  }, [scope, tenantId]);

  const subscriptionQuery = useQuery({
    queryKey: ["admin", "subscription", tenantId, "current"],
    queryFn: async () =>
      unwrapData<TenantSubscriptionPayload | null>(
        (
          await api.get("/admin/subscription", {
            headers: { "X-Tenant-Id": tenantId },
          })
        ).data,
      ) ?? null,
    enabled: Boolean(tenantId),
    retry: false,
    staleTime: 0,
    refetchOnMount: "always",
  });

  const plansQuery = useQuery({
    queryKey: ["admin", "subscription", tenantId, "plans"],
    queryFn: async () =>
      unwrapList<MerchantPlan>(
        (
          await api.get("/subscription/plans", {
            headers: { "X-Tenant-Id": tenantId },
          })
        ).data,
      ),
    enabled: Boolean(tenantId),
    retry: false,
    staleTime: 0,
    refetchOnMount: "always",
    refetchOnWindowFocus: true,
  });

  const paymentMutation = useMutation({
    mutationFn: (variables: { requestTenantId: string; planId: number; couponCode: string }) =>
      ensureOnboardingInvoice(variables.requestTenantId, variables.planId, variables.couponCode),
    onSuccess: async (invoice, variables) => {
      if (activeScopeRef.current !== variables.requestTenantId) return;
      // The admin cache may still contain the first shop's membership/access
      // context. Clear it before mounting AdminStoreGate and AdminAccessProvider,
      // otherwise they can overwrite the newly selected shop.
      await resetOnboardingMerchantCache(queryClient);
      if (activeScopeRef.current !== variables.requestTenantId) return;
      writeRememberedTenant(variables.requestTenantId);
      router.push(storeInvoiceOnboardingPath(invoice.id));
    },
    onError: (error: unknown, variables) => {
      if (activeScopeRef.current !== variables.requestTenantId) return;
      const details = readApiErrorDetails(error);
      const fieldError = details.fieldErrors.coupon_code;
      const message =
        (Array.isArray(fieldError) ? fieldError[0] : fieldError) || details.message?.trim() ||
        "Không thể tạo hoặc mở hoá đơn thanh toán. Vui lòng thử lại.";
      console.error("[create-store] store plan payment error", message);
      setErrorState({ scope: variables.requestTenantId, message });
      toast.error(message);
    },
    onSettled: (_data, error, variables) => {
      if (!error) return;
      if (activeScopeRef.current !== variables.requestTenantId) return;
      const requestKey = `${variables.requestTenantId}:${variables.planId}`;
      if (inFlightRef.current === requestKey) {
        inFlightRef.current = null;
      }
      setPayingState((current) =>
        current &&
        current.scope === variables.requestTenantId &&
        current.planId === variables.planId
          ? null
          : current,
      );
    },
  });

  const plans = plansQuery.data ?? [];
  const subscription = subscriptionQuery.data?.subscription ?? null;
  const currentStatus = String(
    subscription?.status ?? subscriptionQuery.data?.status ?? "none",
  ).toLowerCase();
  const isPaidActive = currentStatus === "active";
  const currentPlan =
    subscription?.plan ??
    plans.find((plan) => Number(plan.id) === Number(subscription?.plan_id)) ??
    null;
  const payingPlanId = payingState?.scope === scope ? payingState.planId : null;
  const paymentError = errorState?.scope === scope ? errorState.message : null;

  const startPayment = (planId: number, couponCode = "") => {
    if (!tenantId || !planId) return;
    if (inFlightRef.current) return;
    const requestKey = `${tenantId}:${planId}`;
    inFlightRef.current = requestKey;
    setErrorState(null);
    setPayingState({ scope: tenantId, planId });
    writeRememberedTenant(tenantId);
    paymentMutation.mutate({ requestTenantId: tenantId, planId, couponCode });
  };

  const refetchAll = async () => {
    await Promise.all([subscriptionQuery.refetch(), plansQuery.refetch()]);
  };

  return {
    plans,
    plansPending: plansQuery.isPending,
    plansError: plansQuery.isError,
    subscription,
    subscriptionPending: subscriptionQuery.isPending,
    subscriptionError: subscriptionQuery.isError,
    currentStatus,
    currentPlan,
    isPaidActive,
    payingPlanId,
    paymentError,
    startPayment,
    clearPaymentError: () => setErrorState(null),
    refetchAll,
  };
}
