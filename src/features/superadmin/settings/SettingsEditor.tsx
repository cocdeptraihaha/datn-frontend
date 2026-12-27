"use client";

import { useRef, useState, type FormEvent } from "react";
import { Save } from "lucide-react";
import { toast } from "sonner";
import api from "@/lib/api";
import { describeMutationError } from "@/lib/superadmin/api";
import { FieldError, Notice, Panel, SA_BTN, SA_FOCUS, SA_INPUT, SA_LABEL, SA_MUTED } from "@/components/superadmin/ui";
import { cn } from "@/lib/utils";
import {
  MAINTENANCE_SCOPES,
  SETTINGS_KEY_MAINTENANCE,
  SETTINGS_KEY_SUPPORT_EMAIL,
  settingsToForm,
  type SettingsFormState,
  type SettingsPayload,
} from "./types";

type SectionProps = { canManage: boolean; onSaved: () => void };

function useSettingSave(key: string, success: string, { canManage, onSaved }: SectionProps) {
  const busy = useRef(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const save = async (value: unknown) => {
    if (!canManage || busy.current) return false;
    busy.current = true;
    setSaving(true);
    setError(null);
    try {
      await api.put("/superadmin/settings", { settings: { [key]: value } });
      toast.success(success);
      onSaved();
      return true;
    } catch (e: unknown) {
      setError(describeMutationError(e, "Không lưu được thay đổi. Vui lòng thử lại."));
      return false;
    } finally {
      busy.current = false;
      setSaving(false);
    }
  };
  return { saving, error, save };
}

function ContactSettings({ value, ...props }: SectionProps & { value: string }) {
  const [email, setEmail] = useState(value);
  const [saved, setSaved] = useState(value);
  const [error, setError] = useState("");
  const request = useSettingSave(SETTINGS_KEY_SUPPORT_EMAIL, "Đã lưu email hỗ trợ.", props);
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const next = email.trim();
    if (!next || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(next)) {
      setError("Nhập địa chỉ email hợp lệ.");
      return;
    }
    if (next !== saved && await request.save(next)) setSaved(next);
  };
  return (
    <Panel title="Thông tin liên hệ">
      <form noValidate onSubmit={submit} className="space-y-3">
        <label htmlFor="settings-email" className={SA_LABEL}>Email hỗ trợ</label>
        <input id="settings-email" type="email" value={email} disabled={!props.canManage || request.saving}
          onChange={e => { setEmail(e.target.value); setError(""); }}
          aria-invalid={Boolean(error)} aria-describedby={error ? "settings-email-error" : undefined}
          className={cn(SA_INPUT, SA_FOCUS)} />
        <FieldError id="settings-email-error" message={error} />
        {request.error && <Notice tone="danger" role="alert">{request.error}</Notice>}
        {props.canManage && <button type="submit" disabled={request.saving || email.trim() === saved} className={cn(SA_BTN, SA_FOCUS)}>
          <Save aria-hidden="true" className="h-4 w-4" />{request.saving ? "Đang lưu…" : "Lưu email hỗ trợ"}
        </button>}
      </form>
    </Panel>
  );
}

type MaintenanceFields = Omit<SettingsFormState, "supportEmail">;

function MaintenanceSettings({ value, ...props }: SectionProps & { value: MaintenanceFields }) {
  const [form, setForm] = useState(value);
  const [baseline, setBaseline] = useState(value);
  const [fieldError, setFieldError] = useState<"scopes" | "message" | null>(null);
  const request = useSettingSave(SETTINGS_KEY_MAINTENANCE, "Đã lưu cài đặt bảo trì.", props);
  const disabled = !props.canManage || request.saving;
  const dirty = form.maintenanceEnabled !== baseline.maintenanceEnabled
    || form.maintenanceMessage.trim() !== baseline.maintenanceMessage.trim()
    || form.maintenanceScopes.length !== baseline.maintenanceScopes.length
    || form.maintenanceScopes.some(s => !baseline.maintenanceScopes.includes(s));
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!dirty) return;
    const message = form.maintenanceMessage.trim();
    if (form.maintenanceEnabled && !form.maintenanceScopes.length) { setFieldError("scopes"); return; }
    if (form.maintenanceEnabled && !message) { setFieldError("message"); return; }
    const finalMessage = message || "Hệ thống đang bảo trì.";
    if (await request.save({ enabled: form.maintenanceEnabled, scopes: form.maintenanceScopes, message: finalMessage })) {
      const next = { ...form, maintenanceMessage: finalMessage };
      setBaseline(next);
      setForm(next);
    }
  };
  return (
    <Panel title="Chế độ bảo trì">
      <form onSubmit={submit} className="space-y-4">
        <label className="flex min-h-11 items-center gap-2 text-sm font-medium">
          <input type="checkbox" checked={form.maintenanceEnabled} disabled={disabled}
            onChange={e => { setFieldError(null); setForm({ ...form, maintenanceEnabled: e.target.checked }); }} />
          Bật chế độ bảo trì
        </label>
        <fieldset aria-describedby={fieldError === "scopes" ? "settings-scopes-error" : undefined}>
          <legend className={SA_LABEL}>Phạm vi áp dụng</legend>
          <div className="mt-1 flex flex-wrap gap-x-5">
            {MAINTENANCE_SCOPES.map(scope => <label key={scope.value} className="flex min-h-10 items-center gap-2 text-sm">
              <input type="checkbox" checked={form.maintenanceScopes.includes(scope.value)} disabled={disabled}
                onChange={e => {
                  setFieldError(null);
                  setForm({ ...form, maintenanceScopes: e.target.checked
                    ? [...form.maintenanceScopes, scope.value]
                    : form.maintenanceScopes.filter(s => s !== scope.value) });
                }} />
              {scope.label}
            </label>)}
          </div>
          <FieldError id="settings-scopes-error" message={fieldError === "scopes" ? "Chọn ít nhất một khu vực bảo trì." : undefined} />
        </fieldset>
        <div>
          <label htmlFor="settings-public-message" className={SA_LABEL}>Thông báo cho người dùng</label>
          <textarea id="settings-public-message" rows={2} maxLength={500} value={form.maintenanceMessage} disabled={disabled}
            onChange={e => { setFieldError(null); setForm({ ...form, maintenanceMessage: e.target.value }); }}
            aria-invalid={fieldError === "message"} aria-describedby={fieldError === "message" ? "settings-message-error" : undefined}
            className={cn(SA_INPUT, SA_FOCUS, "mt-1.5 h-auto py-2")} />
          <FieldError id="settings-message-error" message={fieldError === "message" ? "Nhập thông báo hiển thị khi bảo trì." : undefined} />
        </div>
        {request.error && <Notice tone="danger" role="alert">{request.error}</Notice>}
        {props.canManage && <button type="submit" disabled={disabled || !dirty} className={cn(SA_BTN, SA_FOCUS)}>
          <Save aria-hidden="true" className="h-4 w-4" />{request.saving ? "Đang lưu…" : "Lưu bảo trì"}
        </button>}
      </form>
    </Panel>
  );
}

export default function SettingsEditor({ initial, ...props }: SectionProps & { initial: SettingsPayload }) {
  const { supportEmail, ...maintenance } = settingsToForm(initial);
  return (
    <>
      {!props.canManage && <p className={cn("text-sm", SA_MUTED)}>Bạn chỉ có quyền xem.</p>}
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <MaintenanceSettings key={JSON.stringify(maintenance)} value={maintenance} {...props} />
        <ContactSettings key={supportEmail} value={supportEmail} {...props} />
      </div>
    </>
  );
}
