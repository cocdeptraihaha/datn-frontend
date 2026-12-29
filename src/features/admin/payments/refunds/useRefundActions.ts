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
  tenantId,
}: {
  refetchList: () => Promise<unknown>;
  tenantId: string;
}) {
  const [actionTarget, setActionTarget] = useState<ActionTarget | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [resendingId, setResendingId] = useState<number | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const approveInFlightRef = useRef(false);

  const approve = async (row: OrderRefundRow) => {
    if (
      !tenantId || typeof row.id !== "number" ||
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
      const response = await api.post(`/admin/refunds/${row.id}/approve`, undefined, { headers: { "X-Tenant-Id": tenantId } });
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

  const resendRecipientLink = async (row: OrderRefundRow) => {
    if (!tenantId || typeof row.id !== "number" || row.can_resend_recipient_link !== true ||
      busyId !== null || approveInFlightRef.current) return;

    // Pin the same tenant as the row's query instead of relying on the latest
    // remembered store when a merchant switches tenant.
    approveInFlightRef.current = true;
    setBusyId(row.id);
    setResendingId(row.id);
    setActionError(null);
    try {
      const response = await api.post("/admin/refunds/" + row.id + "/recipient-link", {}, {
        headers: { "X-Tenant-Id": tenantId },
      });
      if (response.data?.data?.queued !== true) {
        const message = "Chưa xác nhận được yêu cầu gửi email.";
        setActionError(message);
        toast.error(message);
        return;
      }
      toast.success("Đã xếp lịch gửi email liên kết hoàn tiền.");
      await refetchList();
    } catch {
      const message = "Chưa gửi được yêu cầu email. Kiểm tra trạng thái hoàn tiền hoặc thử lại sau.";
      setActionError(message);
      toast.error(message);
    } finally {
      approveInFlightRef.current = false;
      setBusyId(null);
      setResendingId(null);
    }
  };

  const closeAction = () => setActionTarget(null);

  return {
    actionTarget,
    setActionTarget,
    closeAction,
    busyId,
    resendingId,
    actionError,
    approve,
    resendRecipientLink,
  };
}

export type RefundActionsState = ReturnType<typeof useRefundActions>;
