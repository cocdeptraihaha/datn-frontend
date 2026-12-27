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
import type { AnnouncementAction, AnnouncementRow } from "./types";

export default function AnnouncementActionDialog({
  kind,
  row,
  onClose,
  onDone,
}: {
  kind: AnnouncementAction;
  row: AnnouncementRow;
  onClose: () => void;
  onDone: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const confirmAction = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await api.post(`${superadminEndpoint("announcements", row.id)}/${kind}`);
      toast.success(kind === "publish" ? "Đã phát thông báo." : "Đã thu hồi thông báo.");
      onDone();
    } catch (caught: unknown) {
      const fieldErrors = getApiFieldErrors(caught);
      const message =
        firstFieldError(fieldErrors, "announcement") ||
        describeMutationError(caught, "Thao tác thông báo thất bại.");
      setError(message);
      toast.error(message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <ConfirmDialog
      title={kind === "publish" ? "Phát thông báo" : "Thu hồi thông báo"}
      description={`Thông báo: ${row.title || row.id}`}
      confirmLabel={kind === "publish" ? "Phát ngay" : "Thu hồi"}
      tone={kind === "revoke" ? "danger" : "primary"}
      busy={busy}
      error={error}
      onCancel={onClose}
      onConfirm={() => void confirmAction()}
    >
      <p className={cn("text-sm", SA_MUTED)}>
        {kind === "publish"
          ? "Thông báo sẽ được gửi đến nhóm đã chọn."
          : "Thông báo sẽ không còn hiển thị hoặc được gửi theo lịch."}
      </p>
    </ConfirmDialog>
  );
}
