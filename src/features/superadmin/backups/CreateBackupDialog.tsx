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
import { ConfirmDialog, SA_MUTED } from "@/components/superadmin/ui";
import { cn } from "@/lib/utils";

export default function CreateBackupDialog({
  onClose,
  onDone,
}: {
  onClose: () => void;
  onDone: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const confirmCreate = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await api.post(superadminEndpoint("backups"), { scope: "central" });
      toast.success("Đã tạo bản sao lưu dữ liệu trung tâm.");
      onDone();
    } catch (caught: unknown) {
      const fieldErrors = getApiFieldErrors(caught);
      const message =
        firstFieldError(fieldErrors, "scope") ||
        describeMutationError(caught, "Tạo bản sao lưu thất bại.");
      setError(message);
      toast.error(message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <ConfirmDialog
      title="Tạo bản sao lưu dữ liệu trung tâm"
      description="Chạy sao lưu ngay trên máy chủ nền tảng (scope=central)."
      confirmLabel="Tạo backup"
      busy={busy}
      error={error}
      onCancel={onClose}
      onConfirm={() => void confirmCreate()}
    >
      <p className={cn("text-sm", SA_MUTED)}>
        Bản sao lưu chỉ gồm dữ liệu trung tâm theo phạm vi `central`. Không thao tác ghi đè dữ liệu sống.
      </p>
    </ConfirmDialog>
  );
}
