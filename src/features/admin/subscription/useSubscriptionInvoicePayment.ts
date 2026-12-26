"use client";

import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { queryKeys } from "@/lib/query-keys";
import { readApiError } from "./subscription-utils";
import {
  SUBSCRIPTION_INVOICE_MAX_POLL_ATTEMPTS,
  SUBSCRIPTION_INVOICE_POLL_INTERVAL_MS,
  fetchSubscriptionInvoice,
  fetchSubscriptionInvoicePdf,
  simulateSubscriptionInvoicePayment,
} from "./subscription-invoice-api";

const isExpired = (value?: string | null) => {
  if (!value) return false;
  const expiresAt = Date.parse(value);
  return Number.isFinite(expiresAt) && Date.now() >= expiresAt;
};

type ScopedMessage = { scope: string; message: string };

export default function useSubscriptionInvoicePayment({
  invoiceId,
  tenantId,
  enabled,
}: {
  invoiceId: string;
  tenantId: string | null;
  enabled: boolean;
}) {
  const queryClient = useQueryClient();
  const scope = `${tenantId ?? ""}:${invoiceId}`;
  const active = enabled && Boolean(tenantId) && Boolean(invoiceId);
  const activeScopeRef = useRef(scope);
  const fetchCountRef = useRef(0);
  const simulateInFlightScopeRef = useRef<string | null>(null);
  const paidInvalidatedRef = useRef<string | null>(null);
  const pdfInFlightScopeRef = useRef<string | null>(null);
  const [pollCountState, setPollCountState] = useState({
    scope,
    count: 0,
  });
  const [simulationRequestedState, setSimulationRequestedState] =
    useState<{ scope: string } | null>(null);
  const [simulateErrorState, setSimulateErrorState] =
    useState<ScopedMessage | null>(null);
  const [pdfErrorState, setPdfErrorState] = useState<ScopedMessage | null>(
    null,
  );
  const [pdfBusyState, setPdfBusyState] = useState({
    scope,
    busy: false,
  });

  useEffect(() => {
    activeScopeRef.current = scope;
    fetchCountRef.current = 0;
    simulateInFlightScopeRef.current = null;
    pdfInFlightScopeRef.current = null;
  }, [scope]);

  const pollCount = pollCountState.scope === scope ? pollCountState.count : 0;
  const simulateError =
    simulateErrorState?.scope === scope ? simulateErrorState.message : null;
  const pdfError =
    pdfErrorState?.scope === scope ? pdfErrorState.message : null;
  const pdfBusy = pdfBusyState.scope === scope && pdfBusyState.busy;

  const detailQuery = useQuery({
    queryKey: ["admin", "subscription", tenantId, "invoice", invoiceId],
    queryFn: async () => {
      if (!tenantId) throw new Error("MISSING_TENANT");
      fetchCountRef.current += 1;
      const nextCount = fetchCountRef.current;
      setPollCountState({ scope, count: nextCount });
      return fetchSubscriptionInvoice(invoiceId, tenantId);
    },
    enabled: active,
    retry: false,
    refetchOnWindowFocus: false,
    staleTime: 0,
    refetchInterval: (query) => {
      if (query.state.status !== "success") return false;
      const invoice = query.state.data;
      if (!invoice || invoice.status !== "pending") return false;
      if (fetchCountRef.current >= SUBSCRIPTION_INVOICE_MAX_POLL_ATTEMPTS) {
        return false;
      }
      if (isExpired(invoice.expires_at)) return false;
      return SUBSCRIPTION_INVOICE_POLL_INTERVAL_MS;
    },
  });

  const detail = detailQuery.data ?? null;
  const simulationRequested =
    simulationRequestedState?.scope === scope && detail?.status === "pending";
  const isPollingPaused =
    detail?.status === "pending" &&
    (pollCount >= SUBSCRIPTION_INVOICE_MAX_POLL_ATTEMPTS ||
      isExpired(detail.expires_at));

  const resetPollBudget = () => {
    fetchCountRef.current = 0;
    setPollCountState({ scope, count: 0 });
  };

  const refreshDetail = async () => {
    resetPollBudget();
    setSimulationRequestedState((current) =>
      current?.scope === scope ? null : current,
    );
    await detailQuery.refetch();
  };

  const simulateMutation = useMutation({
    mutationFn: async (variables: {
      requestTenantId: string;
      requestScope: string;
    }) => {
      const { requestTenantId } = variables;
      if (!requestTenantId) throw new Error("MISSING_TENANT");
      if (!detail || detail.status !== "pending") {
        throw new Error("SIMULATION_NOT_ALLOWED");
      }
      if (detail.tenant_id && detail.tenant_id !== requestTenantId) {
        throw new Error("INVOICE_TENANT_MISMATCH");
      }
      if (detail.can_simulate !== true) {
        throw new Error("SIMULATION_NOT_ALLOWED");
      }
      return simulateSubscriptionInvoicePayment(invoiceId, requestTenantId);
    },
    onSuccess: async (_data, variables) => {
      if (activeScopeRef.current !== variables.requestScope) return;
      if (detail?.tenant_id && detail.tenant_id !== variables.requestTenantId) {
        return;
      }
      setSimulateErrorState(null);
      setSimulationRequestedState({ scope: variables.requestScope });
      toast.success(
        "Đã gửi yêu cầu giả lập thanh toán. Đang chờ hệ thống xác nhận.",
      );
      resetPollBudget();
      await detailQuery.refetch();
    },
    onError: (error: unknown, variables) => {
      if (activeScopeRef.current !== variables.requestScope) return;
      const info = readApiError(
        error,
        "Không thể gửi yêu cầu giả lập thanh toán.",
      );
      console.error("[admin/subscription] simulate invoice payment error", info);
      setSimulateErrorState({
        scope: variables.requestScope,
        message: info.message,
      });
      toast.error(info.message);
    },
  });

  const handleSimulate = () => {
    if (!tenantId || !detail || detail.status !== "pending") return;
    if (detail.can_simulate !== true) return;
    if (detail.tenant_id && detail.tenant_id !== tenantId) return;
    if (simulationRequested) return;
    if (simulateInFlightScopeRef.current === scope) return;
    if (simulateMutation.isPending) return;
    simulateInFlightScopeRef.current = scope;
    simulateMutation.mutate(
      { requestTenantId: tenantId, requestScope: scope },
      {
        onSettled: () => {
          if (simulateInFlightScopeRef.current === scope) {
            simulateInFlightScopeRef.current = null;
          }
        },
      },
    );
  };

  const handleDownloadPdf = async () => {
    if (!tenantId || !detail || pdfBusy) return;
    if (detail.status !== "paid") return;
    if (detail.can_download_pdf !== true) return;
    if (detail.tenant_id && detail.tenant_id !== tenantId) return;
    if (pdfInFlightScopeRef.current === scope) return;
    const requestTenantId = tenantId;
    const requestScope = scope;
    pdfInFlightScopeRef.current = requestScope;
    setPdfBusyState({ scope: requestScope, busy: true });
    setPdfErrorState(null);
    try {
      const response = await fetchSubscriptionInvoicePdf(
        invoiceId,
        requestTenantId,
      );
      if (activeScopeRef.current !== requestScope) return;
      const payload: unknown = response.data;
      const blob =
        typeof Blob !== "undefined" && payload instanceof Blob
          ? payload
          : new Blob([payload as BlobPart], { type: "application/pdf" });
      const objectUrl = URL.createObjectURL(blob);
      try {
        const link = document.createElement("a");
        link.href = objectUrl;
        link.download = `${detail.invoice_number?.trim() || `invoice-${detail.id}`}.pdf`;
        link.rel = "noopener";
        document.body.appendChild(link);
        link.click();
        link.remove();
      } finally {
        URL.revokeObjectURL(objectUrl);
      }
    } catch (error: unknown) {
      if (activeScopeRef.current !== requestScope) return;
      const info = readApiError(error, "Không thể tải PDF hóa đơn.");
      console.error("[admin/subscription] invoice pdf download error", info);
      setPdfErrorState({ scope: requestScope, message: info.message });
      toast.error(info.message);
    } finally {
      if (pdfInFlightScopeRef.current === requestScope) {
        pdfInFlightScopeRef.current = null;
      }
      setPdfBusyState((current) =>
        current.scope === requestScope
          ? { scope: requestScope, busy: false }
          : current,
      );
    }
  };

  useEffect(() => {
    if (!detail || detail.status !== "paid" || !tenantId) return;
    const invalidationKey = `${tenantId}:${detail.id}`;
    if (paidInvalidatedRef.current === invalidationKey) return;
    paidInvalidatedRef.current = invalidationKey;
    void Promise.all([
      queryClient.invalidateQueries({
        queryKey: ["admin", "subscription", tenantId, "current"],
      }),
      queryClient.invalidateQueries({
        queryKey: ["admin", "subscription", tenantId, "plans"],
      }),
      queryClient.invalidateQueries({
        queryKey: ["admin", "subscription", tenantId, "invoices"],
      }),
      queryClient.invalidateQueries({ queryKey: queryKeys.merchantEntitlements(tenantId) }),
      queryClient.invalidateQueries({ queryKey: ["admin", "ai", "settings", tenantId] }),
      queryClient.invalidateQueries({ queryKey: ["admin-ai-settings", tenantId] }),
      queryClient.invalidateQueries({ queryKey: queryKeys.subscriptionState }),
      queryClient.invalidateQueries({ queryKey: queryKeys.subscriptionPlans }),
    ]);
  }, [detail, tenantId, queryClient]);

  return {
    detailQuery,
    detail,
    refreshDetail,
    isPollingPaused,
    simulateMutation,
    handleSimulate,
    simulateError,
    simulationRequested,
    handleDownloadPdf,
    pdfBusy,
    pdfError,
    isTenantMismatch: Boolean(
      detail?.tenant_id && tenantId && detail.tenant_id !== tenantId,
    ),
  };
}
