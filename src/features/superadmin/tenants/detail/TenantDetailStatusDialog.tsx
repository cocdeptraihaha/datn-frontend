"use client";

import { useState } from "react";
import api from "@/lib/api";
import { toast } from "sonner";
import { describeMutationError } from "@/lib/superadmin/api";
import { superadminEndpoint } from "@/lib/superadmin/contract";
import { ConfirmDialog, SA_FOCUS, SA_INPUT, SA_LABEL } from "@/components/superadmin/ui";
import { cn } from "@/lib/utils";

export default function TenantDetailStatusDialog({
  tenantId,
  tenantStatus,
  displayName,
  onClose,
  onDone,
}: {
  tenantId: string | number;
  tenantStatus?: string | null;
  displayName: string | null;
  onClose: () => void;
  onDone: () => void;
}) {
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isActive = tenantStatus === "active";

  const confirm = async () => {
    if (busy) return;
    const nextStatus = isActive ? "suspended" : "active";
    if (nextStatus === "suspended" && !reason.trim()) {
      setError("Vui lòng nhập lý do tạm khóa.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await api.put(superadminEndpoint("tenants", String(tenantId)) + "/status", {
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
      setBusy(false);
    }
  };

  return (
    <ConfirmDialog
      title={isActive ? "Tạm khóa cửa hàng" : "Khôi phục cửa hàng"}
      description={`Cửa hàng: ${displayName} (${tenantId})`}
      confirmLabel={isActive ? "Tạm khóa" : "Khôi phục"}
      tone={isActive ? "danger" : "primary"}
      busy={busy}
      error={error}
      onCancel={onClose}
      onConfirm={() => void confirm()}
    >
      <div>
        <label htmlFor="detail-status-reason" className={SA_LABEL}>
          Lý do {isActive ? "(bắt buộc)" : "(không bắt buộc)"}
        </label>
        <textarea
          id="detail-status-reason"
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          rows={3}
          className={cn(SA_INPUT, "mt-1.5 h-auto py-2", SA_FOCUS)}
        />
      </div>
    </ConfirmDialog>
  );
}
