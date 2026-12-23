"use client";

import { useState } from "react";
import { Save, Settings } from "lucide-react";
import api from "@/lib/api";
import { toast } from "sonner";
import {
  describeMutationError,
  firstFieldError,
  getApiFieldErrors,
} from "@/lib/superadmin/api";
import {
  FieldError,
  Notice,
  Panel,
  SA_BTN,
  SA_FOCUS,
  SA_INPUT,
  SA_LABEL,
  SA_MUTED,
} from "@/components/superadmin/ui";
import { cn } from "@/lib/utils";
import {
  MAINTENANCE_SCOPES,
  SETTINGS_KEY_MAINTENANCE,
  SETTINGS_KEY_SUPPORT_EMAIL,
  settingsToForm,
  type SettingsFormState,
  type SettingsPayload,
} from "./types";

export default function SettingsEditor({
  initial,
  canManage,
  onSaved,
}: {
  initial: SettingsPayload;
  canManage: boolean;
  onSaved: () => void;
}) {
  const [form, setForm] = useState<SettingsFormState>(() => settingsToForm(initial));
  const [errors, setErrors] = useState<Partial<Record<keyof SettingsFormState, string>>>({});
  const [apiError, setApiError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const update = <K extends keyof SettingsFormState>(key: K, value: SettingsFormState[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  const toggleScope = (scope: string) => {
    setForm((prev) => ({
      ...prev,
      maintenanceScopes: prev.maintenanceScopes.includes(scope)
        ? prev.maintenanceScopes.filter((item) => item !== scope)
        : [...prev.maintenanceScopes, scope],
    }));
  };

  const validate = (): boolean => {
    const next: Partial<Record<keyof SettingsFormState, string>> = {};
    if (!form.supportEmail.trim()) next.supportEmail = "Vui lòng nhập email hỗ trợ.";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.supportEmail.trim())) {
      next.supportEmail = "Email hỗ trợ không hợp lệ.";
    }
    if (form.maintenanceEnabled && form.maintenanceScopes.length === 0) {
      next.maintenanceScopes = "Chọn ít nhất một phạm vi bảo trì.";
    }
    if (form.maintenanceEnabled && !form.maintenanceMessage.trim()) {
      next.maintenanceMessage = "Vui lòng nhập thông báo bảo trì khi bật.";
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const save = async () => {
    if (!canManage || saving) return;
    if (!validate()) return;
    setSaving(true);
    setApiError(null);
    const settings: Record<string, unknown> = {
      [SETTINGS_KEY_SUPPORT_EMAIL]: form.supportEmail.trim(),
      [SETTINGS_KEY_MAINTENANCE]: {
        enabled: form.maintenanceEnabled,
        scopes: form.maintenanceScopes,
        message: form.maintenanceMessage.trim() || "Hệ thống đang bảo trì.",
      },
    };
    try {
      await api.put("/superadmin/settings", {
        settings,
        reason: form.reason.trim() || undefined,
      });
      toast.success("Đã lưu cấu hình nền tảng.");
      setForm((prev) => ({ ...prev, reason: "" }));
      onSaved();
    } catch (error: unknown) {
      const fieldErrors = getApiFieldErrors(error);
      const map: Record<string, keyof SettingsFormState> = {
        [SETTINGS_KEY_SUPPORT_EMAIL]: "supportEmail",
        [SETTINGS_KEY_MAINTENANCE]: "maintenanceMessage",
        [`settings.${SETTINGS_KEY_SUPPORT_EMAIL}`]: "supportEmail",
        [`settings.${SETTINGS_KEY_MAINTENANCE}`]: "maintenanceMessage",
        [`settings.${SETTINGS_KEY_MAINTENANCE}.message`]: "maintenanceMessage",
      };
      const next: Partial<Record<keyof SettingsFormState, string>> = {};
      for (const [apiKey, formKey] of Object.entries(map)) {
        const msg = firstFieldError(fieldErrors, apiKey);
        if (msg) next[formKey] = msg;
      }
      setErrors(next);
      const message = describeMutationError(error, "Lưu cấu hình thất bại.");
      setApiError(message);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Panel title="Liên hệ hỗ trợ" actions={<Settings className="h-4 w-4 text-[var(--sa-accent)]" aria-hidden="true" />}>
        <div className="space-y-3">
          <div>
            <label htmlFor="settings-support-email" className={SA_LABEL}>Email hỗ trợ *</label>
            <input
              id="settings-support-email"
              type="email"
              value={form.supportEmail}
              onChange={(event) => update("supportEmail", event.target.value)}
              disabled={!canManage}
              aria-invalid={errors.supportEmail ? true : undefined}
              className={cn(SA_INPUT, "mt-1.5", SA_FOCUS)}
            />
            <FieldError id="settings-support-email-error" message={errors.supportEmail} />
            <p className={cn("mt-1 text-xs", SA_MUTED)}>Email này hiển thị cho chủ cửa hàng khi shop bị tạm khóa.</p>
          </div>
        </div>
      </Panel>

      <Panel title="Chế độ bảo trì" description="Bảo trì không khóa cổng Super Admin để vẫn tắt được chế độ này.">
        <div className="space-y-3">
          <label className="flex items-start gap-2 text-sm">
            <input
              type="checkbox"
              checked={form.maintenanceEnabled}
              onChange={(event) => update("maintenanceEnabled", event.target.checked)}
              disabled={!canManage}
              className="mt-1 h-4 w-4"
            />
            <span>
              Bật chế độ bảo trì
              <span className={cn("block text-xs", SA_MUTED)}>
                Backend chặn theo phạm vi đã chọn và luôn cho phép đường quản trị.
              </span>
            </span>
          </label>
          <fieldset>
            <legend className={SA_LABEL}>Phạm vi bảo trì</legend>
            <div className="mt-1.5 grid gap-1.5 sm:grid-cols-2">
              {MAINTENANCE_SCOPES.map((scope) => (
                <label key={scope.value} className="flex items-start gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={form.maintenanceScopes.includes(scope.value)}
                    onChange={() => toggleScope(scope.value)}
                    disabled={!canManage}
                    className="mt-1 h-4 w-4"
                  />
                  <span>
                    {scope.label}
                    <span className={cn("block font-mono text-[11px]", SA_MUTED)}>{scope.value}</span>
                  </span>
                </label>
              ))}
            </div>
            <FieldError id="settings-maintenance-scopes-error" message={errors.maintenanceScopes} />
          </fieldset>
          <div>
            <label htmlFor="settings-maintenance-message" className={SA_LABEL}>Thông báo bảo trì</label>
            <textarea
              id="settings-maintenance-message"
              value={form.maintenanceMessage}
              onChange={(event) => update("maintenanceMessage", event.target.value)}
              disabled={!canManage}
              rows={3}
              aria-invalid={errors.maintenanceMessage ? true : undefined}
              className={cn(SA_INPUT, "mt-1.5 h-auto py-2", SA_FOCUS)}
            />
            <FieldError id="settings-maintenance-message-error" message={errors.maintenanceMessage} />
          </div>
        </div>
      </Panel>

      <Panel title="Lưu cấu hình" className="flex flex-col justify-between lg:col-span-2">
        <div className="space-y-3">
          <div>
            <label htmlFor="settings-reason" className={SA_LABEL}>Lý do thay đổi (không bắt buộc)</label>
            <input
              id="settings-reason"
              value={form.reason}
              onChange={(event) => update("reason", event.target.value)}
              disabled={!canManage}
              placeholder="Ví dụ: bật bảo trì storefront tối nay"
              className={cn(SA_INPUT, "mt-1.5", SA_FOCUS)}
            />
          </div>
          {apiError ? <Notice tone="danger" role="alert">{apiError}</Notice> : null}
          {!canManage ? (
            <Notice tone="muted">Bạn chỉ có quyền xem cấu hình; không thể chỉnh sửa.</Notice>
          ) : (
            <p className={cn("text-sm", SA_MUTED)}>
              Cấu hình sai bị backend từ chối theo schema; dữ liệu form được giữ nguyên khi lỗi để sửa và gửi lại. Mỗi lần lưu ghi lịch sử có thể khôi phục.
            </p>
          )}
        </div>
        <div className="mt-4 flex justify-end">
          <button type="button" onClick={() => void save()} disabled={!canManage || saving} className={cn(SA_BTN, SA_FOCUS)}>
            <Save className="h-4 w-4" aria-hidden="true" />
            {saving ? "Đang lưu…" : "Lưu cấu hình"}
          </button>
        </div>
      </Panel>
    </div>
  );
}
