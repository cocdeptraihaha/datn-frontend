"use client";

import { useRef, useState, type FormEvent } from "react";
import MaintenanceSettings from "./MaintenanceSettings";
import { Save } from "lucide-react";
import { toast } from "sonner";
import api from "@/lib/api";
import { describeMutationError } from "@/lib/superadmin/api";
import { FieldError, Notice, Panel, SA_BTN, SA_FOCUS, SA_INPUT, SA_LABEL, SA_MUTED } from "@/components/superadmin/ui";
import { cn } from "@/lib/utils";
import {
  SETTINGS_KEY_SUPPORT_EMAIL,
  settingsToForm,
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
