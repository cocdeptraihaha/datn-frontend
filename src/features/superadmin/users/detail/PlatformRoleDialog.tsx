"use client";

import { useState } from "react";
import { KeyRound } from "lucide-react";
import api from "@/lib/api";
import { toast } from "sonner";
import {
  describeMutationError,
  firstFieldError,
  getApiFieldErrors,
} from "@/lib/superadmin/api";
import { ROLE_LABELS, superadminEndpoint } from "@/lib/superadmin/contract";
import {
  FieldError,
  LoadingBlock,
  Modal,
  SA_BTN,
  SA_BTN_SECONDARY,
  SA_FOCUS,
  SA_INPUT,
  SA_LABEL,
  SA_MUTED,
  SA_SELECT,
} from "@/components/superadmin/ui";
import { cn } from "@/lib/utils";
import type { UserDetail } from "./types";

export default function PlatformRoleDialog({
  user,
  roleOptions,
  loading,
  onClose,
  onDone,
}: {
  user: UserDetail;
  roleOptions: string[];
  loading: boolean;
  onClose: () => void;
  onDone: () => void;
}) {
  const [roleName, setRoleName] = useState(user.platform_role || user.effective_platform_role || "");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const confirm = async () => {
    if (busy) return;
    if (!roleName) {
      setError("Vui lòng chọn vai trò nền tảng.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await api.put(`${superadminEndpoint("users", String(user.id))}/platform-role`, {
        platform_role: roleName,
        reason: reason.trim() || undefined,
      });
      toast.success("Đã cập nhật vai trò nền tảng.");
      onDone();
    } catch (caught: unknown) {
      const fieldErrors = getApiFieldErrors(caught);
      const message =
        firstFieldError(fieldErrors, "platform_role") ||
        describeMutationError(caught, "Cập nhật vai trò thất bại.");
      setError(message);
      toast.error(message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      title="Gán vai trò nền tảng"
      description={`Tài khoản: ${user.email || user.name}. Chỉ gán được vai trò trong nhóm quyền hiện có của bạn.`}
      onClose={onClose}
    >
      <div className="space-y-4">
        {loading ? (
          <LoadingBlock label="Đang tải vai trò…" />
        ) : (
          <div>
            <label htmlFor="user-platform-role" className={SA_LABEL}>Vai trò nền tảng</label>
            <select
              id="user-platform-role"
              value={roleName}
              onChange={(event) => setRoleName(event.target.value)}
              className={cn(SA_SELECT, "mt-1.5", SA_FOCUS)}
            >
              <option value="">-- Chọn vai trò --</option>
              {roleOptions.map((name) => (
                <option key={name} value={name}>
                  {ROLE_LABELS[name] ?? name} ({name})
                </option>
              ))}
            </select>
            {roleOptions.length === 0 ? (
              <p className={cn("mt-1 text-xs", SA_MUTED)}>Không có vai trò nào được phép gán ngoài phạm vi quyền của bạn.</p>
            ) : null}
          </div>
        )}
        <div>
          <label htmlFor="user-role-reason" className={SA_LABEL}>Lý do (không bắt buộc)</label>
          <textarea
            id="user-role-reason"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            rows={2}
            className={cn(SA_INPUT, "mt-1.5 h-auto py-2", SA_FOCUS)}
          />
        </div>
        {error ? <FieldError id="user-role-error" message={error} /> : null}
        <p className={cn("text-xs", SA_MUTED)}>
          Không thể tự thay đổi vai trò của mình hoặc hạ quyền super admin cuối cùng.
        </p>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className={cn(SA_BTN_SECONDARY, SA_FOCUS)}>
            Hủy
          </button>
          <button type="button" onClick={() => void confirm()} disabled={busy} className={cn(SA_BTN, SA_FOCUS)}>
            <KeyRound className="h-4 w-4" aria-hidden="true" />
            {busy ? "Đang lưu…" : "Lưu vai trò"}
          </button>
        </div>
      </div>
    </Modal>
  );
}
