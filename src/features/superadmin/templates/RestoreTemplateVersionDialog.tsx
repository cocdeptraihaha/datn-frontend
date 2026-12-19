"use client";

import { useState } from "react";
import api from "@/lib/api";
import { toast } from "sonner";
import { describeMutationError } from "@/lib/superadmin/api";
import { superadminEndpoint } from "@/lib/superadmin/contract";
import { ConfirmDialog, SA_MUTED } from "@/components/superadmin/ui";
import { cn } from "@/lib/utils";
import type { TemplateVersion } from "./types";

export default function RestoreTemplateVersionDialog({
  templateId,
  version,
  onClose,
  onDone,
}: {
  templateId: string | number;
  version: TemplateVersion;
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
      await api.post(
        `${superadminEndpoint("templates", templateId)}/versions/${encodeURIComponent(String(version.version))}/restore`,
      );
      toast.success("Đã khôi phục phiên bản mẫu.");
      onDone();
    } catch (caught: unknown) {
      const message = describeMutationError(caught, "Khôi phục phiên bản thất bại.");
      setError(message);
      toast.error(message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <ConfirmDialog
      title="Khôi phục phiên bản mẫu"
      description={`Phiên bản v${version.version}`}
      confirmLabel="Khôi phục"
      tone="danger"
      busy={busy}
      error={error}
      onCancel={onClose}
      onConfirm={() => void confirmRestore()}
    >
      <p className={cn("text-sm", SA_MUTED)}>Nội dung phiên bản đã chọn sẽ được tạo thành phiên bản mới; lịch sử hiện tại vẫn giữ.</p>
    </ConfirmDialog>
  );
}
