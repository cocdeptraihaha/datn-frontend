"use client";

import { useState } from "react";
import api from "@/lib/api";
import { toast } from "sonner";
import { describeMutationError } from "@/lib/superadmin/api";
import { superadminEndpoint } from "@/lib/superadmin/contract";
import { ConfirmDialog, SA_MUTED } from "@/components/superadmin/ui";
import { cn } from "@/lib/utils";

export type ToggleSuperAdminUser = {
  id: number;
  email: string;
  is_super_admin: boolean;
};

export default function ToggleSuperAdminDialog({
  user,
  onClose,
  onDone,
}: {
  user: ToggleSuperAdminUser;
  onClose: () => void;
  onDone: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const confirm = async () => {
    if (busy) return;
    const nextVal = !user.is_super_admin;
    setBusy(true);
    setError(null);
    try {
      await api.put(`${superadminEndpoint("users", user.id)}/super-admin`, {
        is_super_admin: nextVal,
      });
      toast.success(
        nextVal
          ? `Đã cấp quyền Super Admin cho ${user.email}.`
          : `Đã thu hồi quyền Super Admin của ${user.email}.`,
      );
      onDone();
    } catch (caught: unknown) {
      const message = describeMutationError(caught, "Thao tác phân quyền thất bại.");
      setError(message);
      toast.error(message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <ConfirmDialog
      title={user.is_super_admin ? "Thu hồi quyền Super Admin" : "Cấp quyền Super Admin"}
      description={`Tài khoản: ${user.email}`}
      confirmLabel={user.is_super_admin ? "Thu hồi quyền" : "Cấp quyền"}
      tone={user.is_super_admin ? "danger" : "primary"}
      busy={busy}
      error={error}
      onCancel={onClose}
      onConfirm={() => void confirm()}
    >
      <p className={cn("text-sm", SA_MUTED)}>
        Không thể tự thu hồi quyền của chính mình hoặc làm mất quản trị viên cuối cùng. Backend sẽ từ chối nếu vi phạm.
      </p>
    </ConfirmDialog>
  );
}
