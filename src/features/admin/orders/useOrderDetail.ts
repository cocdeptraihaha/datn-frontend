"use client";

import { useEffect } from "react";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import api from "@/lib/api";
import { unwrapData } from "@/lib/apiEnvelope";
import { queryKeys } from "@/lib/query-keys";
import { useAdminInvalidate } from "@/features/admin/queries";
import type { CodEvidenceConfirmPayload } from "@/components/admin/CodEvidenceDialog";
import type { CodEvidenceKind } from "@/lib/payment-form-schema";

export default function useOrderDetail() {
  const { identifier } = useParams();
  const orderQuery = useQuery({
    queryKey: queryKeys.adminOrderDetail(String(identifier)),
    queryFn: async () => {
      const res = await api.get(`/admin/orders/${identifier}`);
      return unwrapData<Record<string, unknown>>(res.data);
    },
  });
  const invalidateAdmin = useAdminInvalidate();
  const order: unknown = orderQuery.data ?? null;
  const loading = orderQuery.isLoading;
  const typedOrder = (order ?? {}) as Record<string, unknown>;
  const allowedActions: string[] = Array.isArray(typedOrder.allowed_actions)
    ? (typedOrder.allowed_actions as string[])
    : [];
  const error = orderQuery.isError
    ? (orderQuery.error as { response?: { data?: { message?: string } } })
        .response?.data?.message || "Failed to load order"
    : null;

  useEffect(() => {
    if (orderQuery.isError) toast.error("Failed to load order details");
  }, [orderQuery.isError]);

  const updateStatus = async (updates: {
    status?: string;
    fulfillment_status?: string;
  }) => {
    try {
      await api.put(`/admin/orders/${identifier}/status`, updates);
      toast.success("Đã cập nhật đơn hàng");
      invalidateAdmin("orders", true);
      await orderQuery.refetch();
    } catch (err: unknown) {
      toast.error(
        (err as { response?: { data?: { message?: string } } }).response?.data
          ?.message || "Cập nhật trạng thái thất bại",
      );
    }
  };

  // COD money is evidence-backed: collection records the customer paying the
  // courier; remittance (which marks paid) is a separate owner/admin step.
  // Collection defaults to the order total; remittance defaults to what was
  // actually collected, since the two can legitimately differ.
  const codDefaultAmount = (kind: CodEvidenceKind): number =>
    kind === "collection"
      ? Number(typedOrder.grand_total ?? 0)
      : Number(
          (typedOrder.cod as { collected_dong?: number } | undefined)
            ?.collected_dong ??
            typedOrder.grand_total ??
            0,
        );

  const recordCod = async (
    kind: CodEvidenceKind,
    payload: CodEvidenceConfirmPayload,
  ): Promise<void> => {
    await api.post(`/admin/orders/${identifier}/cod/${kind}`, {
      reference: payload.reference,
      amount_dong: payload.amountDong,
    });
    toast.success("Đã ghi nhận sự kiện COD");
    invalidateAdmin("orders", true);
    await orderQuery.refetch();
  };

  const handleRefused = async () => {
    try {
      await api.put(`/admin/orders/${identifier}/status`, {
        status: "cancelled",
      });
      toast.success("Đã ghi nhận khách từ chối nhận và hủy đơn");
      invalidateAdmin("orders", true);
      await orderQuery.refetch();
    } catch (err: unknown) {
      toast.error(
        (err as { response?: { data?: { message?: string } } }).response?.data
          ?.message || "Không thể hủy đơn",
      );
    }
  };

  return {
    identifier,
    order,
    typedOrder,
    loading,
    error,
    allowedActions,
    updateStatus,
    codDefaultAmount,
    recordCod,
    handleRefused,
  };
}
