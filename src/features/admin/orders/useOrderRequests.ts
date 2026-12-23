"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import api from "@/lib/api";
import { unwrapList } from "@/lib/apiEnvelope";

export type AdminOrderRequestItem = {
  order_item_id: number | string;
  quantity: number;
};

export type AdminOrderRequest = {
  id: number | string;
  type: "return" | "refund" | string;
  status: "pending" | "approved" | "rejected" | string;
  reason?: string | null;
  items?: AdminOrderRequestItem[] | null;
  amount_dong?: number | string | null;
  decision_note?: string | null;
  created_at?: string | null;
};

export const adminOrderRequestsKey = (orderId: number | string) =>
  ["admin", "orders", String(orderId), "requests"] as const;

export const useAdminOrderRequestsQuery = (
  orderId: number | string,
  enabled: boolean,
) =>
  useQuery({
    queryKey: adminOrderRequestsKey(orderId),
    queryFn: async ({ signal }) => {
      const response = await api.get(`/admin/orders/${orderId}/requests`, {
        signal,
      });
      return unwrapList<AdminOrderRequest>(response.data);
    },
    enabled,
    staleTime: 0,
  });

export type OrderDecisionInput = {
  requestId: number | string;
  status: "approved" | "rejected";
  decision_note: string;
};

export const useDecideAdminOrderRequestMutation = (
  orderId: number | string,
) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      requestId,
      status,
      decision_note,
    }: OrderDecisionInput) =>
      (
        await api.post(
          `/admin/orders/${orderId}/requests/${requestId}/decision`,
          { status, decision_note },
        )
      ).data,
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: adminOrderRequestsKey(orderId),
        }),
        queryClient.invalidateQueries({ queryKey: ["admin", "orders"] }),
      ]);
    },
  });
};
