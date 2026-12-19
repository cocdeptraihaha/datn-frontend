"use client";

import { useState } from "react";
import api from "@/lib/api";
import { toast } from "sonner";
import { describeMutationError } from "@/lib/superadmin/api";
import { superadminEndpoint } from "@/lib/superadmin/contract";
import { ConfirmDialog, SA_MUTED } from "@/components/superadmin/ui";
import { cn } from "@/lib/utils";
import type { UserDetail, UserSession } from "./types";

export default function RevokeSessionDialog({
  user,
  session,
  revokeAll,
  onClose,
  onDone,
}: {
  user: UserDetail;
  session: UserSession | null;
  revokeAll: boolean;
  onClose: () => void;
  onDone: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const confirm = async () => {
    if (busy) return;
    if (!session && !revokeAll) return;
    setBusy(true);
    setError(null);
    try {
      if (session) {
        await api.delete(
          `${superadminEndpoint("users", String(user.id))}/sessions/${encodeURIComponent(String(session.id))}`,
        );
        toast.success("Đã thu hồi phiên đăng nhập.");
      } else {
        await api.delete(`${superadminEndpoint("users", String(user.id))}/sessions`);
        toast.success("Đã thu hồi toàn bộ phiên đăng nhập.");
      }
      onDone();
    } catch (caught: unknown) {
      const message = describeMutationError(caught, "Không thể thu hồi phiên đăng nhập.");
      setError(message);
      toast.error(message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <ConfirmDialog
      title={session ? "Thu hồi phiên đăng nhập" : "Thu hồi toàn bộ phiên"}
      description={
        session
          ? `Phiên: ${session.name || `Token #${session.id}`}`
          : `Tài khoản: ${user.email || user.name}`
      }
      confirmLabel="Thu hồi"
      tone="danger"
      busy={busy}
      error={error}
      onCancel={onClose}
      onConfirm={() => void confirm()}
    >
      <p className={cn("text-sm", SA_MUTED)}>
        {session
          ? "Phiên này sẽ bị đăng xuất ngay lập tức; các phiên khác không đổi."
          : "Toàn bộ phiên của tài khoản sẽ bị đăng xuất; người dùng phải đăng nhập lại."}
      </p>
    </ConfirmDialog>
  );
}
