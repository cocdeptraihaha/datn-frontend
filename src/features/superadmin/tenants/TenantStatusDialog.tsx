"use client";

import { useRef, useState } from "react";
import { toast } from "sonner";
import { describeMutationError } from "@/lib/superadmin/api";
import {
  ConfirmDialog,
  SA_FOCUS,
  SA_INPUT,
  SA_LABEL,
  SA_MUTED,
} from "@/components/superadmin/ui";
import { cn } from "@/lib/utils";
import { tenantLabel, type TenantItem } from "./types";
import { useUpdateTenantStatus } from "./tenant-status";

export default function TenantStatusDialog({
  tenant,
  nextStatus,
  onClose,
  onDone,
}: {
  tenant: TenantItem;
  nextStatus: "active" | "suspended";
  onClose: () => void;
  onDone: () => void;
}) {
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submittingRef = useRef(false);
  const updateStatus = useUpdateTenantStatus();

  const confirm = async () => {
    if (submittingRef.current) return;
    if (nextStatus === "suspended" && !reason.trim()) {
      setError("Vui lòng nhập lý do tạm khóa cửa hàng.");
      return;
    }
    submittingRef.current = true;
    setBusy(true);
    setError(null);
    try {
      await updateStatus.mutateAsync({
        tenantId: tenant.id,
        status: nextStatus,
        reason: reason.trim() || undefined,
      });
      toast.success(nextStatus === "suspended" ? "Đã tạm khóa cửa hàng." : "Đã khôi phục cửa hàng.");
      onDone();
    } catch (caught: unknown) {
      const message = describeMutationError(caught, "Cập nhật trạng thái thất bại.");
      setError(message);
      toast.error(message);
    } finally {
      submittingRef.current = false;
      setBusy(false);
    }
  };

  return (
    <ConfirmDialog
      title={nextStatus === "suspended" ? "Tạm khóa cửa hàng" : "Khôi phục cửa hàng"}
      description={`Cửa hàng: ${tenantLabel(tenant)} (${tenant.id})`}
      confirmLabel={nextStatus === "suspended" ? "Tạm khóa" : "Khôi phục"}
      tone={nextStatus === "suspended" ? "danger" : "primary"}
      busy={busy}
      error={error}
      onCancel={onClose}
      onConfirm={() => void confirm()}
    >
      <p className={cn("text-sm", SA_MUTED)}>
        {nextStatus === "suspended"
          ? "Cửa hàng sẽ ngừng bán, chặn ghi từ merchant và hiển thị lý do cho chủ cửa hàng. Dữ liệu và lịch sử được giữ nguyên."
          : "Cửa hàng hoạt động trở lại và giữ nguyên dữ liệu hiện có."}
      </p>
      <div>
        <label htmlFor="tenant-status-reason" className={SA_LABEL}>
          Lý do {nextStatus === "suspended" ? "(bắt buộc)" : "(không bắt buộc)"}
        </label>
        <textarea
          id="tenant-status-reason"
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          rows={3}
          className={cn(SA_INPUT, "mt-1.5 h-auto py-2", SA_FOCUS)}
          placeholder="Ví dụ: vi phạm điều khoản, quá hạn thanh toán…"
        />
      </div>
    </ConfirmDialog>
  );
}
