"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import api from "@/lib/api";
import { toast } from "sonner";
import {
  describeMutationError,
  firstFieldError,
  getApiFieldErrors,
  getApiStatus,
} from "@/lib/superadmin/api";
import { superadminEndpoint } from "@/lib/superadmin/contract";
import {
  FieldError,
  Modal,
  Notice,
  SA_BTN,
  SA_BTN_SECONDARY,
  SA_FOCUS,
  SA_INPUT,
  SA_LABEL,
  SA_MUTED,
} from "@/components/superadmin/ui";
import { cn } from "@/lib/utils";

export type UserAccountTarget = {
  id: string | number;
  name?: string | null;
  email?: string | null;
};

type AccountField = "name" | "email" | "password" | "password_confirmation";
type AccountFieldErrors = Partial<Record<AccountField, string>>;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function UserAccountModal({
  mode,
  user,
  onClose,
  onSaved,
}: {
  mode: "create" | "edit";
  user?: UserAccountTarget | null;
  onClose: () => void;
  onSaved?: () => void;
}) {
  const isCreate = mode === "create";
  const [name, setName] = useState(isCreate ? "" : (user?.name ?? ""));
  const [email, setEmail] = useState(isCreate ? "" : (user?.email ?? ""));
  const [password, setPassword] = useState("");
  const [passwordConfirmation, setPasswordConfirmation] = useState("");
  const [fieldErrors, setFieldErrors] = useState<AccountFieldErrors>({});
  const [apiError, setApiError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const clearField = (field: AccountField) => {
    setFieldErrors((prev) => ({ ...prev, [field]: undefined }));
    setApiError(null);
  };

  const submit = async () => {
    if (saving) return;
    const trimmedName = name.trim();
    const trimmedEmail = email.trim();
    const errors: AccountFieldErrors = {};

    if (!trimmedName) errors.name = "Vui lòng nhập họ tên.";
    if (!trimmedEmail) errors.email = "Vui lòng nhập email.";
    else if (!EMAIL_PATTERN.test(trimmedEmail)) errors.email = "Email không hợp lệ.";

    if (isCreate) {
      if (!password) errors.password = "Vui lòng nhập mật khẩu.";
      if (!passwordConfirmation) errors.password_confirmation = "Vui lòng xác nhận mật khẩu.";
      else if (password && passwordConfirmation !== password) {
        errors.password_confirmation = "Mật khẩu xác nhận không khớp.";
      }
    } else if (password) {
      if (!passwordConfirmation) errors.password_confirmation = "Vui lòng xác nhận mật khẩu mới.";
      else if (passwordConfirmation !== password) {
        errors.password_confirmation = "Mật khẩu xác nhận không khớp.";
      }
    } else if (passwordConfirmation) {
      errors.password = "Vui lòng nhập mật khẩu mới.";
    }

    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    const payload: Record<string, string> = {
      name: trimmedName,
      email: trimmedEmail,
    };
    if (isCreate) {
      payload.password = password;
      payload.password_confirmation = passwordConfirmation;
    } else if (password) {
      payload.password = password;
      payload.password_confirmation = passwordConfirmation;
    }

    setSaving(true);
    setApiError(null);
    try {
      if (isCreate) {
        await api.post(superadminEndpoint("users"), payload);
        toast.success("Đã tạo tài khoản.");
      } else {
        await api.put(superadminEndpoint("users", user?.id ?? ""), payload);
        toast.success("Đã cập nhật tài khoản.");
      }
      onSaved?.();
      onClose();
    } catch (error: unknown) {
      const apiFields = getApiFieldErrors(error);
      setFieldErrors({
        name: firstFieldError(apiFields, "name"),
        email: firstFieldError(apiFields, "email"),
        password: firstFieldError(apiFields, "password"),
        password_confirmation: firstFieldError(apiFields, "password_confirmation"),
      });
      const message = describeMutationError(
        error,
        isCreate ? "Không thể tạo tài khoản." : "Không thể cập nhật tài khoản.",
      );
      setApiError(message);
      toast.error(message);
      console.error("[superadmin/users] save account error", getApiStatus(error) ?? "unknown");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      title={isCreate ? "Tạo tài khoản" : "Chỉnh sửa tài khoản"}
      description={
        isCreate
          ? "Tạo tài khoản trung tâm mới. Mật khẩu chỉ gửi một chiều và không hiển thị lại."
          : "Cập nhật thông tin tài khoản. Để trống mật khẩu để giữ nguyên mật khẩu hiện tại."
      }
      onClose={onClose}
    >
      <div className="space-y-4">
        <div>
          <label htmlFor="user-account-name" className={SA_LABEL}>
            Họ tên *
          </label>
          <input
            id="user-account-name"
            autoComplete="name"
            value={name}
            onChange={(event) => {
              setName(event.target.value);
              clearField("name");
            }}
            aria-invalid={fieldErrors.name ? true : undefined}
            className={cn(SA_INPUT, "mt-1.5", SA_FOCUS)}
          />
          <FieldError id="user-account-name-error" message={fieldErrors.name} />
        </div>
        <div>
          <label htmlFor="user-account-email" className={SA_LABEL}>
            Email *
          </label>
          <input
            id="user-account-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
              clearField("email");
            }}
            aria-invalid={fieldErrors.email ? true : undefined}
            className={cn(SA_INPUT, "mt-1.5", SA_FOCUS)}
          />
          <FieldError id="user-account-email-error" message={fieldErrors.email} />
        </div>
        <div>
          <label htmlFor="user-account-password" className={SA_LABEL}>
            {isCreate ? "Mật khẩu *" : "Mật khẩu mới (không bắt buộc)"}
          </label>
          <input
            id="user-account-password"
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(event) => {
              setPassword(event.target.value);
              clearField("password");
            }}
            aria-invalid={fieldErrors.password ? true : undefined}
            placeholder={isCreate ? "" : "Để trống để giữ nguyên mật khẩu hiện tại"}
            className={cn(SA_INPUT, "mt-1.5", SA_FOCUS)}
          />
          <FieldError id="user-account-password-error" message={fieldErrors.password} />
        </div>
        <div>
          <label htmlFor="user-account-password-confirmation" className={SA_LABEL}>
            {isCreate ? "Xác nhận mật khẩu *" : "Xác nhận mật khẩu mới"}
          </label>
          <input
            id="user-account-password-confirmation"
            type="password"
            autoComplete="new-password"
            value={passwordConfirmation}
            onChange={(event) => {
              setPasswordConfirmation(event.target.value);
              clearField("password_confirmation");
            }}
            aria-invalid={fieldErrors.password_confirmation ? true : undefined}
            className={cn(SA_INPUT, "mt-1.5", SA_FOCUS)}
          />
          <FieldError
            id="user-account-password-confirmation-error"
            message={fieldErrors.password_confirmation}
          />
        </div>
        {apiError ? (
          <Notice tone="danger" role="alert">
            {apiError}
          </Notice>
        ) : null}
        <p className={cn("text-xs", SA_MUTED)}>
          POST /users và PUT /users/&#123;id&#125; yêu cầu quyền users.manage và vai trò Super Admin.
        </p>
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className={cn(SA_BTN_SECONDARY, SA_FOCUS)}
          >
            Hủy
          </button>
          <button
            type="button"
            onClick={() => void submit()}
            disabled={saving}
            className={cn(SA_BTN, SA_FOCUS)}
          >
            {saving ? <Loader2 className="h-4 w-4 motion-safe:animate-spin" aria-hidden="true" /> : null}
            {saving ? "Đang lưu…" : isCreate ? "Tạo tài khoản" : "Lưu thay đổi"}
          </button>
        </div>
      </div>
    </Modal>
  );
}
