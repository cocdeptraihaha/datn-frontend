"use client";

import { useState } from "react";
import api from "@/lib/api";
import { toast } from "sonner";
import {
  describeMutationError,
  getApiStatus,
} from "@/lib/superadmin/api";
import { superadminEndpoint } from "@/lib/superadmin/contract";
import { ConfirmDialog, SA_MUTED } from "@/components/superadmin/ui";
import { cn } from "@/lib/utils";
import type { AppItem } from "./AppFormFields";

export default function AppDeleteDialog({
  app,
  onClose,
  onDone,
}: {
  app: AppItem;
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
      await api.delete(superadminEndpoint("apps", app.id));
      toast.success("Đã xóa ứng dụng.");
      onDone();
    } catch (caught: unknown) {
      const status = getApiStatus(caught);
      const fallback =
        status === 409
          ? "Ứng dụng đã có lượt cài đặt nên không thể xóa."
          : "Không thể xóa ứng dụng.";
      const message = describeMutationError(caught, fallback);
      setError(message);
      toast.error(message);
      console.error("[superadmin/apps] delete error", status ?? "unknown");
    } finally {
      setBusy(false);
    }
  };

  return (
    <ConfirmDialog
      title="Xóa ứng dụng"
      description={`Ứng dụng: ${app.name || `#${app.id}`}`}
      confirmLabel="Xóa ứng dụng"
      tone="danger"
      busy={busy}
      error={error}
      onCancel={onClose}
      onConfirm={() => void confirmDelete()}
    >
      <p className={cn("text-sm", SA_MUTED)}>
        Ứng dụng đã có lượt cài đặt (installations_count &gt; 0) sẽ không thể xóa; backend từ chối với mã 409 và dữ liệu cài đặt được giữ nguyên.
      </p>
    </ConfirmDialog>
  );
}
