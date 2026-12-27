"use client";

import { useRef, useState } from "react";
import { toast } from "sonner";
import api from "@/lib/api";
import { unwrapMessage } from "@/lib/apiEnvelope";
import {
  getApiErrorMessage,
  isAfterSaleLinkedRefund,
  refundRecipientMissing,
  type OrderRefundRow,
} from "@/components/admin/paymentOperations";
import type { RefundActionKind } from "@/components/admin/RefundActionDialog";

export type ActionTarget = { kind: RefundActionKind; row: OrderRefundRow };

export function useRefundActions({
  refetchList,
}: {
  refetchList: () => Promise<unknown>;
}) {
  const [actionTarget, setActionTarget] = useState<ActionTarget | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const approveInFlightRef = useRef(false);

  const approve = async (row: OrderRefundRow) => {
    if (
      typeof row.id !== "number" ||
      isAfterSaleLinkedRefund(row) ||
      refundRecipientMissing(row) ||
      busyId !== null ||
      approveInFlightRef.current
    ) {
      return;
    }
    approveInFlightRef.current = true;
    try {
      setBusyId(row.id);
      setActionError(null);
      const response = await api.post(`/admin/refunds/${row.id}/approve`);
      toast.success(
        unwrapMessage(response.data) || "Đã duyệt yêu cầu hoàn tiền.",
      );
      await refetchList();
    } catch (error: unknown) {
      console.error("[admin-refunds] approve error", error);
      const message = getApiErrorMessage(
        error,
        "Không thể duyệt yêu cầu hoàn tiền.",
      );
      setActionError(message);
      toast.error(message);
    } finally {
      approveInFlightRef.current = false;
      setBusyId(null);
    }
  };

  const closeAction = () => setActionTarget(null);

  return {
    actionTarget,
    setActionTarget,
    closeAction,
    busyId,
    actionError,
    approve,
  };
}

export type RefundActionsState = ReturnType<typeof useRefundActions>;
