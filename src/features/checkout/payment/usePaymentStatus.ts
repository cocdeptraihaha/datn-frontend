"use client";

import { useRef } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import api from "@/lib/api";
import { unwrapData } from "@/lib/apiEnvelope";
import type { SepayBankHubStatus } from "./types";

const POLL_INTERVAL_MS = 4_000;

export function usePaymentStatus(
  orderNumber: string,
  token: string | null | undefined,
) {
  const statusQuery = useQuery({
    queryKey: ["checkout", "sepay-bank-hub", "status", orderNumber],
    enabled: Boolean(orderNumber && token),
    queryFn: async () => {
      if (!orderNumber) throw new Error("MISSING_ORDER");
      if (!token) throw new Error("MISSING_TOKEN");

      const response = await api.get("/checkout/sepay-bank-hub/status", {
        headers: { "X-Payment-Token": token },
      });

      const data = unwrapData<SepayBankHubStatus>(response.data);

      if (!data || data.order_number !== orderNumber) {
        throw new Error("ORDER_MISMATCH");
      }

      return data;
    },
    retry: (failureCount, error) => {
      const code = error instanceof Error ? error.message : "";
      if (
        code === "ORDER_MISMATCH" ||
        code === "MISSING_ORDER" ||
        code === "MISSING_TOKEN"
      ) {
        return false;
      }
      return failureCount < 2;
    },
    retryDelay: (attemptIndex) =>
      Math.min(1_000 * 2 ** attemptIndex, POLL_INTERVAL_MS),
    staleTime: 0,
    refetchInterval: ({ state }) => {
      if (state.data?.status !== "pending") return false;
      const rawExpiry = state.data.expires_at;
      if (rawExpiry) {
        const expiryMs = Date.parse(rawExpiry);
        if (Number.isFinite(expiryMs) && Date.now() >= expiryMs) {
          return false;
        }
      }
      return POLL_INTERVAL_MS;
    },
    refetchIntervalInBackground: false,
  });

  const simulateMutation = useMutation({
    mutationFn: async () => {
      if (!orderNumber) throw new Error("MISSING_ORDER");
      if (!token) throw new Error("MISSING_TOKEN");

      // The status page never trusts this response as proof of payment: 202
      // only means the sandbox accepted the request. The webhook/IPN still has
      // to confirm, and the status query keeps polling until it does.
      try {
        const response = await api.post(
          "/checkout/sepay-bank-hub/simulate",
          { order_number: orderNumber },
          { headers: { "X-Payment-Token": token } },
        );

        return response.status;
      } catch (error) {
        const status = (
          error as { response?: { status?: unknown } } | null
        )?.response?.status;
        console.error(
          "sepay bank hub simulation request failed",
          typeof status === "number"
            ? `status ${status}`
            : error instanceof Error
              ? error.message
              : "unknown error",
        );
        throw error;
      } finally {
        try {
          await statusQuery.refetch();
        } catch {
          // The status query renders its own error state.
        }
      }
    },
  });

  const simulateInFlightRef = useRef(false);

  const handleSimulate = () => {
    if (!orderNumber || !token) return;
    if (
      simulateInFlightRef.current ||
      simulateMutation.isPending ||
      simulateMutation.isSuccess
    ) {
      return;
    }
    simulateInFlightRef.current = true;
    simulateMutation.mutate(undefined, {
      onSettled: () => {
        simulateInFlightRef.current = false;
      },
    });
  };

  return { statusQuery, simulateMutation, handleSimulate };
}
