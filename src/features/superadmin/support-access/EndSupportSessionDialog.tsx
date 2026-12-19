"use client";

import { useState } from "react";
import api from "@/lib/api";
import { toast } from "sonner";
import { describeMutationError } from "@/lib/superadmin/api";
import { superadminEndpoint } from "@/lib/superadmin/contract";
import { ConfirmDialog, SA_MUTED } from "@/components/superadmin/ui";
import { cn } from "@/lib/utils";
import type { SupportSession } from "./types";

export default function EndSupportSessionDialog({
  session,
  onClose,
  onDone,
}: {
  session: SupportSession;
  onClose: () => void;
  onDone: (session: SupportSession) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const confirmEnd = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await api.post(`${superadminEndpoint("support-access", session.id)}/end`);
      toast.success("Đã kết thúc phiên truy cập hỗ trợ.");
      onDone(session);
    } catch (caught: unknown) {
      const message = describeMutationError(caught, "Kết thúc phiên hỗ trợ thất bại.");
      setError(message);
      toast.error(message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <ConfirmDialog
      title="Kết thúc phiên truy cập hỗ trợ"
      description={`Cửa hàng: ${session.tenant_id || "—"}`}
      confirmLabel="Kết thúc phiên"
      tone="danger"
      busy={busy}
      error={error}
      onCancel={onClose}
      onConfirm={() => void confirmEnd()}
    >
      <p className={cn("text-sm", SA_MUTED)}>Không gian hỗ trợ của cửa hàng sẽ bị khóa và không truy cập được dữ liệu phạm vi shop ngay lập tức.</p>
    </ConfirmDialog>
  );
}
