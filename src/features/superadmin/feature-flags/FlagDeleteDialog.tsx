"use client";

import { useState } from "react";
import api from "@/lib/api";
import { toast } from "sonner";
import { describeMutationError } from "@/lib/superadmin/api";
import { superadminEndpoint } from "@/lib/superadmin/contract";
import { ConfirmDialog } from "@/components/superadmin/ui";
import type { FeatureFlag } from "./types";

export default function FlagDeleteDialog({
  flag,
  onClose,
  onDone,
}: {
  flag: FeatureFlag;
  onClose: () => void;
  onDone: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const confirmDelete = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await api.delete(superadminEndpoint("feature-flags", flag.id));
      toast.success("Đã xóa cờ tính năng.");
      onDone();
    } catch (caught: unknown) {
      const message = describeMutationError(caught, "Không thể xóa cờ tính năng.");
      setError(message);
      toast.error(message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <ConfirmDialog
      title={`Xóa cờ ${flag.key || flag.id}`}
      description="Xóa cờ tính năng khỏi cấu hình nền tảng?"
      confirmLabel="Xóa cờ"
      tone="danger"
      busy={busy}
      error={error}
      onCancel={onClose}
      onConfirm={() => void confirmDelete()}
    />
  );
}
