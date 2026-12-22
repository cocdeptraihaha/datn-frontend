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
import { useRoleChoices } from "./useRoleChoices";
import PermissionPreview from "./PermissionPreview";

export default function PlatformRoleDialog({
  user,
  onClose,
  onDone,
}: {
  user: UserDetail;
  onClose: () => void;
  onDone: () => void;
}) {
  const [roleName, setRoleName] = useState(
    user.effective_platform_role ||
      user.platform_role ||
      (user.is_super_admin ? "super_admin" : ""),
  );
  const { query, options, selected, canRemove, canSubmit, catalog } =
    useRoleChoices(user, roleName);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const confirm = async () => {
    if (busy || !canSubmit) return;
    setBusy(true);
    setError(null);
    try {
      await api.put(
        `${superadminEndpoint("users", String(user.id))}/platform-role`,
        {
          platform_role: roleName === "__remove" ? null : roleName,
          reason: reason.trim() || undefined,
        },
      );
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
      title="Cấp quyền"
      busy={busy}
      wide
      description={`Tài khoản: ${user.email || user.name}. Chỉ gán được vai trò trong nhóm quyền hiện có của bạn.`}
      onClose={onClose}
    >
      <div className="space-y-4">
        {query.isLoading ? (
          <LoadingBlock label="Đang tải vai trò…" />
        ) : query.isError ? (
          <button
            type="button"
            className={cn(SA_BTN_SECONDARY, SA_FOCUS)}
            onClick={() => query.refetch()}
          >
            Không tải được vai trò. Thử lại
          </button>
        ) : (
          <div className="space-y-2">
            <label htmlFor="user-platform-role" className={SA_LABEL}>
              Vai trò nền tảng
            </label>
            <select
              id="user-platform-role"
              value={roleName}
              onChange={(event) => {
                setRoleName(event.target.value);
                setError(null);
              }}
              disabled={busy}
              className={cn(SA_SELECT, SA_FOCUS)}
            >
              <option value="" disabled>
                Chọn vai trò
              </option>
              {options.map(({ name }) => (
                <option key={name} value={name}>
                  {ROLE_LABELS[name] ?? name}
                </option>
              ))}
              {canRemove ? (
                <option value="__remove">Thu hồi quyền nền tảng</option>
              ) : null}
            </select>
            {selected || roleName === "__remove" ? (
              <PermissionPreview
                permissions={selected?.permissions ?? []}
                catalog={catalog}
              />
            ) : null}
          </div>
        )}
        <div>
          <label htmlFor="user-role-reason" className={SA_LABEL}>
            Lý do (không bắt buộc)
          </label>
          <textarea
            id="user-role-reason"
            disabled={busy}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            rows={2}
            className={cn(SA_INPUT, "mt-1.5 h-auto py-2", SA_FOCUS)}
          />
        </div>
        {error ? <FieldError id="user-role-error" message={error} /> : null}
        <p className={cn("text-xs", SA_MUTED)}>
          Không thể tự thay đổi vai trò của mình hoặc hạ quyền super admin cuối
          cùng.
        </p>
        <div className="flex justify-end gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            className={cn(SA_BTN_SECONDARY, SA_FOCUS)}
          >
            Hủy
          </button>
          <button
            type="button"
            onClick={() => void confirm()}
            disabled={busy || !canSubmit}
            className={cn(SA_BTN, SA_FOCUS)}
          >
            <KeyRound className="h-4 w-4" aria-hidden="true" />
            {busy ? "Đang lưu…" : "Lưu vai trò"}
          </button>
        </div>
      </div>
    </Modal>
  );
}
