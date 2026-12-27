"use client";

import { useRef, useState, type ReactNode } from "react";
import { ConfirmDialog, SA_FOCUS, SA_INPUT, SA_LABEL } from "@/components/superadmin/ui";
import { getApiFieldErrors, getApiStatus } from "@/lib/superadmin/api";
import { cn } from "@/lib/utils";

type Props = {
  title: string;
  description: string;
  confirmLabel: string;
  verifyPassword: boolean;
  onClose: () => void;
  onConfirm: (password: string) => Promise<void>;
  children?: ReactNode;
};

export default function SettingsConfirmDialog({
  title, description, confirmLabel, verifyPassword, onClose, onConfirm, children,
}: Props) {
  const input = useRef<HTMLInputElement>(null);
  const pending = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const confirm = async () => {
    if (pending.current) return;
    const password = input.current?.value ?? "";
    if (verifyPassword && !password) { input.current?.reportValidity(); return; }
    pending.current = true;
    if (input.current) input.current.value = "";
    setBusy(true);
    setError("");
    try {
      await onConfirm(password);
    } catch (caught: unknown) {
      const status = getApiStatus(caught);
      if (status === 429) setError("Đã thử quá nhiều lần. Vui lòng thử lại sau.");
      else if (getApiFieldErrors(caught).current_password) setError("Không thể xác nhận mật khẩu.");
      else if (status === 403) setError("Bạn không có quyền thực hiện thao tác này.");
      else setError("Không thể cập nhật cấu hình. Vui lòng làm mới và kiểm tra lại.");
    } finally {
      pending.current = false;
      setBusy(false);
    }
  };
  return (
    <ConfirmDialog title={title} description={description} confirmLabel={confirmLabel}
      tone="danger" busy={busy} error={error} onCancel={onClose} onConfirm={() => void confirm()}>
      {children}
      {verifyPassword && <label className="block space-y-1.5">
        <span className={SA_LABEL}>Mật khẩu quản trị hiện tại</span>
        <input ref={input} type="password" autoComplete="current-password" required disabled={busy}
          className={cn(SA_INPUT, SA_FOCUS)} />
      </label>}
    </ConfirmDialog>
  );
}
