"use client";

import { useState } from "react";
import api from "@/lib/api";
import { toast } from "sonner";
import {
  describeMutationError,
  firstFieldError,
  getApiFieldErrors,
} from "@/lib/superadmin/api";
import { superadminEndpoint } from "@/lib/superadmin/contract";
import { ConfirmDialog, SA_FOCUS, SA_INPUT, SA_LABEL, SA_MUTED } from "@/components/superadmin/ui";
import { cn } from "@/lib/utils";
import type { UserDetail } from "./types";

export default function UserStatusDialog({
  user,
  onClose,
  onDone,
}: {
  user: UserDetail;
  onClose: () => void;
  onDone: () => void;
}) {
  const locked = Boolean(user.is_locked || user.locked_at);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const confirm = async () => {
    if (busy) return;
    if (!locked && !reason.trim()) {
      setError("Vui lòng nhập lý do khóa tài khoản.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      if (locked) {
        await api.post(`${superadminEndpoint("users", String(user.id))}/unlock`, {
          reason: reason.trim() || undefined,
        });
        toast.success("Đã mở khóa tài khoản; người dùng cần đăng nhập lại.");
      } else {
        await api.put(`${superadminEndpoint("users", String(user.id))}/lock`, {
          reason: reason.trim(),
        });
        toast.success("Đã khóa tài khoản và vô hiệu hóa toàn bộ phiên hiện có.");
      }
      onDone();
    } catch (caught: unknown) {
      const fieldErrors = getApiFieldErrors(caught);
      const message =
        firstFieldError(fieldErrors, "reason") ||
        firstFieldError(fieldErrors, "user") ||
        describeMutationError(caught, "Cập nhật trạng thái tài khoản thất bại.");
      setError(message);
      toast.error(message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <ConfirmDialog
      title={locked ? "Mở khóa tài khoản" : "Khóa tài khoản"}
      description={`Tài khoản: ${user.email || user.name || user.id}`}
      confirmLabel={locked ? "Mở khóa" : "Khóa tài khoản"}
      tone={locked ? "primary" : "danger"}
      busy={busy}
      error={error}
      onCancel={onClose}
      onConfirm={() => void confirm()}
    >
      <p className={cn("text-sm", SA_MUTED)}>
        {locked
          ? "Mở khóa cho phép người dùng đăng nhập lại từ đầu; phiên cũ không tự khôi phục."
          : "Khóa tài khoản sẽ xóa toàn bộ token/phiên đang mở của tài khoản này."}
      </p>
      <div>
        <label htmlFor="user-status-reason" className={SA_LABEL}>
          Lý do {locked ? "(không bắt buộc)" : "(bắt buộc)"}
        </label>
        <textarea
          id="user-status-reason"
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          rows={3}
          className={cn(SA_INPUT, "mt-1.5 h-auto py-2", SA_FOCUS)}
        />
      </div>
    </ConfirmDialog>
  );
}
