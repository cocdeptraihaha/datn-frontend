"use client";

import { useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import api from "@/lib/api";
import { unwrapData, unwrapEntity } from "@/lib/apiEnvelope";
import { queryKeys } from "@/lib/query-keys";
import type { CodEvidenceConfirmPayload } from "@/components/admin/CodEvidenceDialog";
import type { CodEvidenceKind } from "@/lib/payment-form-schema";
import { useOptionalAdminAccess } from "@/components/admin/paymentOperations";

type OrderWriteError = {
  response?: { status?: number; data?: { message?: string; code?: string } };
} | null;

const isAmbiguousWriteError = (error: unknown) => {
  const status = (error as OrderWriteError)?.response?.status;
  return typeof status !== "number" || status === 0 || status >= 500;
};

const errorMessage = (error: unknown, fallback: string) =>
  (error as OrderWriteError)?.response?.data?.message || fallback;

const errorCode = (error: unknown) =>
  (error as OrderWriteError)?.response?.data?.code;

const isStaleMoneyError = (error: unknown) => {
  const code = errorCode(error);
  return (
    code === "already_collected" ||
    code === "already_remitted" ||
    code === "already_paid"
  );
};

const staleMoneyActions = (error: unknown) => {
  const code = errorCode(error);
  if (code === "already_collected") return ["record_cod_collection"];
  if (code === "already_remitted") return ["record_cod_remittance"];
  if (code === "already_paid") {
    return ["record_cod_collection", "record_cod_remittance"];
  }
  return [];
};

const syncFailureMessage =
  "Không thể đồng bộ lại đơn hàng. Vui lòng mở lại đơn hàng để kiểm tra.";
const staleMoneySyncMessage =
  "Đơn hàng đã thay đổi. Đã đồng bộ lại trạng thái.";

export default function useOrderDetail() {
  const { identifier } = useParams();
  const queryClient = useQueryClient();
  const access = useOptionalAdminAccess();
  const tenantId = access?.tenantId ?? null;
  const detailKey = queryKeys.adminOrderDetail(String(identifier), tenantId);
  const [isUpdating, setIsUpdating] = useState(false);
  const writeInFlightRef = useRef(false);
  const orderQuery = useQuery({
    queryKey: detailKey,
    queryFn: async () => {
      const res = await api.get(`/admin/orders/${identifier}`, { headers: tenantId ? { "X-Tenant-Id": tenantId } : undefined });
      return unwrapData<Record<string, unknown>>(res.data);
    },
  });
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

  const mergeOrder = (saved: Record<string, unknown>) => {
    queryClient.setQueryData<Record<string, unknown>>(detailKey, (current) =>
      current ? { ...current, ...saved } : saved,
    );
  };

  const refreshOrderQueries = () =>
    Promise.all([
      queryClient.invalidateQueries({
        queryKey: ["admin", "orders"],
        predicate: (query) =>
          (query.queryKey.length === 5 && query.queryKey[2] === tenantId) ||
          (query.queryKey.length === 3 && typeof query.queryKey[2] === "object" && query.queryKey[2] !== null),
      }),
      queryClient.invalidateQueries({ queryKey: ["products"] }),
      queryClient.invalidateQueries({ queryKey: ["categories"] }),
    ]);

  const removeAllowedActions = (actions: string[]) => {
    if (actions.length === 0) return;
    queryClient.setQueryData<Record<string, unknown>>(
      detailKey,
      (current) => {
        if (!current || !Array.isArray(current.allowed_actions)) return current;
        const allowed = current.allowed_actions as unknown[];
        return {
          ...current,
          allowed_actions: allowed.filter(
            (action) => !actions.includes(String(action)),
          ),
        };
      },
    );
  };

  const resyncOrder = async (): Promise<boolean> => {
    let synced = false;
    try {
      const response = await api.get(`/admin/orders/${identifier}`, { headers: tenantId ? { "X-Tenant-Id": tenantId } : undefined });
      const fresh = unwrapEntity<Record<string, unknown>>(response.data);
      if (fresh && typeof fresh === "object" && !Array.isArray(fresh)) {
        queryClient.setQueryData(detailKey, fresh);
        synced = true;
      }
    } catch {
      // Keep the last confirmed order when the resync GET fails.
    }
    await refreshOrderQueries().catch(() => undefined);
    return synced;
  };
  const submitStatusUpdate = async (
    updates: { status?: string; fulfillment_status?: string },
    successMessage: string,
    fallbackError: string,
  ) => {
    if (writeInFlightRef.current) return;
    writeInFlightRef.current = true;
    setIsUpdating(true);
    try {
      const response = await api.put(
        `/admin/orders/${identifier}/status`,
        updates,
      );
      const saved = unwrapEntity<Record<string, unknown>>(response.data);
      if (saved) mergeOrder(saved);
      toast.success(successMessage);
      // The status write returns a lean resource. On cancellation there may
      // be a new pending refund, visible only on the full order detail.
      if (updates.status === "cancelled") {
        if (!(await resyncOrder())) toast.error(syncFailureMessage);
      } else {
        await refreshOrderQueries().catch(() => undefined);
      }
    } catch (err: unknown) {
      const duplicate = isStaleMoneyError(err);
      if (isAmbiguousWriteError(err) || duplicate) {
        const synced = await resyncOrder();
        if (!synced) removeAllowedActions(staleMoneyActions(err));
        toast.error(
          synced
            ? duplicate
              ? staleMoneySyncMessage
              : "Không xác nhận được phản hồi từ máy chủ. Đã đồng bộ lại đơn hàng."
            : syncFailureMessage,
        );
      } else {
        toast.error(errorMessage(err, fallbackError));
      }
    } finally {
      writeInFlightRef.current = false;
      setIsUpdating(false);
    }
  };

  const updateStatus = (updates: {
    status?: string;
    fulfillment_status?: string;
  }) =>
    submitStatusUpdate(
      updates,
      "Đã cập nhật đơn hàng",
      "Cập nhật trạng thái thất bại",
    );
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
    if (writeInFlightRef.current) {
      throw new Error("Thao tác khác đang được xử lý.");
    }
    writeInFlightRef.current = true;
    setIsUpdating(true);
    try {
      const response = await api.post(`/admin/orders/${identifier}/cod/${kind}`, {
        reference: payload.reference,
        amount_dong: payload.amountDong,
      });
      const saved = unwrapEntity<Record<string, unknown>>(response.data);
      if (saved) mergeOrder(saved);
      toast.success("Đã ghi nhận sự kiện COD");
      const synced = await resyncOrder();
      if (!synced) {
        removeAllowedActions([
          "record_cod_collection",
          "record_cod_remittance",
        ]);
        toast.error(syncFailureMessage);
      }
    } catch (err: unknown) {
      const duplicate = isStaleMoneyError(err);
      if (isAmbiguousWriteError(err) || duplicate) {
        const synced = await resyncOrder();
        if (!synced) {
          const attempted =
            kind === "collection"
              ? "record_cod_collection"
              : "record_cod_remittance";
          removeAllowedActions([
            ...new Set([attempted, ...staleMoneyActions(err)]),
          ]);
        }
        toast.error(
          synced
            ? duplicate
              ? staleMoneySyncMessage
              : "Không xác nhận được phản hồi từ máy chủ. Đã đồng bộ lại đơn hàng."
            : syncFailureMessage,
        );
        return;
      }
      throw err;
    } finally {
      writeInFlightRef.current = false;
      setIsUpdating(false);
    }
  };
  const handleRefused = () =>
    submitStatusUpdate(
      { status: "cancelled" },
      "Đã ghi nhận khách từ chối nhận và hủy đơn",
      "Không thể hủy đơn",
    );

  return {
    identifier,
    order,
    typedOrder,
    loading,
    error,
    allowedActions,
    isUpdating,
    updateStatus,
    codDefaultAmount,
    recordCod,
    handleRefused,
  };
}