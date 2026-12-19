"use client";

import { useState } from "react";
import api from "@/lib/api";
import { toast } from "sonner";
import { describeMutationError } from "@/lib/superadmin/api";
import { superadminEndpoint } from "@/lib/superadmin/contract";
import { ConfirmDialog, SA_MUTED } from "@/components/superadmin/ui";
import { cn } from "@/lib/utils";

export type ComponentItem = {
  id: string | number;
  key?: string | null;
  name?: string | null;
  category?: string | null;
  description?: string | null;
  is_enabled?: boolean | null;
  is_premium?: boolean | null;
  required_plan_id?: number | null;
  updated_at?: string | null;
};

export const componentIsEnabled = (component: ComponentItem): boolean => Boolean(component.is_enabled);

export default function ToggleComponentDialog({
  component,
  onClose,
  onDone,
}: {
  component: ComponentItem;
  onClose: () => void;
  onDone: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const enabled = componentIsEnabled(component);
  const next = !enabled;

  const confirmToggle = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await api.put(superadminEndpoint("components", component.id), { is_enabled: next });
      toast.success(next ? "Đã bật quyền sử dụng thành phần." : "Đã tắt quyền sử dụng thành phần.");
      onDone();
    } catch (caught: unknown) {
      const message = describeMutationError(caught, "Cập nhật quyền thành phần thất bại.");
      setError(message);
      toast.error(message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <ConfirmDialog
      title={enabled ? "Tắt quyền sử dụng thành phần" : "Bật quyền sử dụng thành phần"}
      description={`Thành phần: ${component.name || component.key || component.id}`}
      confirmLabel={enabled ? "Tắt quyền" : "Bật quyền"}
      tone={enabled ? "danger" : "primary"}
      busy={busy}
      error={error}
      onCancel={onClose}
      onConfirm={() => void confirmToggle()}
    >
      <p className={cn("text-sm", SA_MUTED)}>
        {enabled
          ? "Thành phần sẽ bị chặn lưu/publish cho cửa hàng sử dụng nó; trang đã xuất bản vẫn được giữ."
          : "Thành phần sẽ khả dụng theo quyền gói/cửa hàng tương ứng."}
      </p>
    </ConfirmDialog>
  );
}
