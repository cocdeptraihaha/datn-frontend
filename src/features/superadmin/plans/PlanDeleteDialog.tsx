"use client";

import { useState } from "react";
import api from "@/lib/api";
import { toast } from "sonner";
import { describeMutationError } from "@/lib/superadmin/api";
import { superadminEndpoint } from "@/lib/superadmin/contract";
import { ConfirmDialog } from "@/components/superadmin/ui";
import type { PlanItem } from "./types";

export default function PlanDeleteDialog({
  plan,
  onClose,
  onDone,
}: {
  plan: PlanItem;
  onClose: () => void;
  onDone: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const confirm = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await api.delete(superadminEndpoint("plans", plan.id));
      toast.success("Đã xóa gói cước.");
      onDone();
    } catch (caught: unknown) {
      const message = describeMutationError(caught, "Không thể xóa gói cước.");
      setError(message);
      toast.error(message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <ConfirmDialog
      title={`Xóa gói ${plan.name}`}
      description="Gói đã có cửa hàng dùng sẽ không thể xóa; hãy tắt gói để giữ lịch sử."
      confirmLabel="Xóa gói"
      tone="danger"
      busy={busy}
      error={error}
      onCancel={onClose}
      onConfirm={() => void confirm()}
    />
  );
}
