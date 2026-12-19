"use client";

import { useState } from "react";
import api from "@/lib/api";
import { toast } from "sonner";
import { describeMutationError } from "@/lib/superadmin/api";
import { ConfirmDialog, SA_MUTED } from "@/components/superadmin/ui";
import { cn } from "@/lib/utils";
import { settingsDateTime as dateTime, type SettingsHistory } from "./types";

export default function RestoreSettingsDialog({
  entry,
  onClose,
  onDone,
}: {
  entry: SettingsHistory;
  onClose: () => void;
  onDone: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const confirmRestore = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await api.post(`/superadmin/settings/history/${encodeURIComponent(String(entry.id))}/restore`);
      toast.success("Đã khôi phục cấu hình từ lịch sử.");
      onDone();
    } catch (caught: unknown) {
      const message = describeMutationError(caught, "Khôi phục cấu hình thất bại.");
      setError(message);
      toast.error(message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <ConfirmDialog
      title="Khôi phục cấu hình"
      description={`Khôi phục cấu hình "${entry.key || "—"}" về giá trị lúc ${dateTime(entry.created_at)}?`}
      confirmLabel="Khôi phục"
      tone="danger"
      busy={busy}
      error={error}
      onCancel={onClose}
      onConfirm={() => void confirmRestore()}
    >
      <p className={cn("text-sm", SA_MUTED)}>
        Giá trị hiện tại sẽ được thay bằng giá trị trước đó; phiên bản hiện tại vẫn được lưu vào lịch sử. Bí mật chỉ khôi phục bản mã hóa cũ, không hiển thị.
      </p>
    </ConfirmDialog>
  );
}
