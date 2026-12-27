"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import { toast } from "sonner";
import { FieldError, Panel, SA_FOCUS, SA_INPUT, SA_LABEL, SA_MUTED } from "@/components/superadmin/ui";
import api from "@/lib/api";
import { cn } from "@/lib/utils";
import SettingsConfirmDialog from "./SettingsConfirmDialog";
import { MAINTENANCE_SCOPES, SETTINGS_KEY_MAINTENANCE, type SettingsFormState } from "./types";

type MaintenanceFields = Omit<SettingsFormState, "supportEmail">;
type Props = { value: MaintenanceFields; canManage: boolean; onSaved: () => void };
type Command = { enabled: false } | { enabled: true; scopes: string[]; message: string };

export default function MaintenanceSettings({ value, canManage, onSaved }: Props) {
  const [enabled, setEnabled] = useState(value.maintenanceEnabled);
  const [scopes, setScopes] = useState(value.maintenanceScopes);
  const [message, setMessage] = useState(value.maintenanceMessage);
  const [fieldError, setFieldError] = useState<"scopes" | "message" | null>(null);
  const [command, setCommand] = useState<Command | null>(null);
  const locked = !canManage || enabled || command !== null;
  const openConfirmation = () => {
    if (!canManage || command) return;
    if (enabled) { setCommand({ enabled: false }); return; }
    if (!scopes.length) { setFieldError("scopes"); return; }
    if (!message.trim()) { setFieldError("message"); return; }
    setFieldError(null);
    setCommand({ enabled: true, scopes: [...scopes], message: message.trim() });
  };
  const apply = async (password: string) => {
    if (!command || !canManage) return;
    await api.put("/superadmin/settings", {
      settings: { [SETTINGS_KEY_MAINTENANCE]: command }, current_password: password,
    });
    setEnabled(command.enabled);
    if (command.enabled) setMessage(command.message);
    setCommand(null);
    toast.success(command.enabled ? "Đã bật bảo trì." : "Đã tắt bảo trì.");
    onSaved();
  };
  return (
    <Panel title="Chế độ bảo trì">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <span className={SA_LABEL}>Trạng thái bảo trì</span>
          <button type="button" role="switch" aria-label="Chế độ bảo trì" aria-checked={enabled}
            disabled={!canManage || command !== null} onClick={openConfirmation}
            className={cn("inline-flex min-h-11 items-center gap-3 rounded-lg px-1 text-sm font-semibold disabled:cursor-not-allowed", SA_FOCUS)}>
            <span aria-hidden="true" className={cn("relative inline-flex h-6 w-11 items-center rounded-full border-2 border-transparent motion-safe:transition-colors",
              enabled ? "bg-[var(--sa-accent)]" : "bg-[var(--sa-muted)]")}>
              <span className={cn("size-4 rounded-full bg-white shadow-sm motion-safe:transition-transform",
                enabled ? "translate-x-[22px]" : "translate-x-0.5")} />
            </span>
            {enabled ? "Đang bật" : "Đang tắt"}
          </button>
        </div>
        <fieldset disabled={locked} aria-describedby={fieldError === "scopes" ? "settings-scopes-error" : undefined}>
          <legend className={SA_LABEL}>Phạm vi áp dụng</legend>
          <div className="mt-2 space-y-2">
            {MAINTENANCE_SCOPES.map(scope => {
              const selected = scopes.includes(scope.value);
              return <label key={scope.value} className={cn("flex min-h-11 items-center gap-2 rounded-lg border px-3 py-2 text-sm",
                selected ? "border-[var(--sa-accent)] bg-[var(--sa-panel-raised)]" : "border-[var(--sa-border)]",
                !locked && "cursor-pointer")}>
                <input type="checkbox" checked={selected} disabled={locked} className="peer sr-only"
                  onChange={e => {
                    setFieldError(null);
                    setScopes(e.target.checked ? [...scopes, scope.value] : scopes.filter(s => s !== scope.value));
                  }} />
                <span aria-hidden="true" className={cn("grid size-4 shrink-0 place-items-center rounded border peer-focus-visible:ring-2 peer-focus-visible:ring-[var(--sa-accent)] peer-focus-visible:ring-offset-2",
                  selected ? "border-[var(--sa-accent)] bg-[var(--sa-accent)] text-[var(--sa-on-accent)]" : "border-[var(--sa-muted)]")}>
                  {selected && <Check className="size-3" strokeWidth={3} />}
                </span>
                {scope.label}
              </label>;
            })}
          </div>
          <FieldError id="settings-scopes-error" message={fieldError === "scopes" ? "Chọn ít nhất một khu vực bảo trì." : undefined} />
        </fieldset>
      </div>
      <div className="mt-4">
        <label htmlFor="settings-public-message" className={SA_LABEL}>Thông báo cho người dùng</label>
        <textarea id="settings-public-message" rows={2} maxLength={500} value={message} disabled={locked}
          onChange={e => { setFieldError(null); setMessage(e.target.value); }}
          aria-invalid={fieldError === "message"} aria-describedby={fieldError === "message" ? "settings-message-error" : undefined}
          className={cn(SA_INPUT, SA_FOCUS, "mt-1.5 h-auto py-2")} />
        <FieldError id="settings-message-error" message={fieldError === "message" ? "Nhập thông báo hiển thị khi bảo trì." : undefined} />
        {enabled && canManage && <p className={cn("mt-1 text-xs", SA_MUTED)}>Tắt bảo trì để chỉnh phạm vi hoặc thông báo.</p>}
      </div>
      {command && canManage && <SettingsConfirmDialog verifyPassword
        title={command.enabled ? "Bật bảo trì?" : "Tắt bảo trì?"}
        description={command.enabled
          ? "Phạm vi: " + MAINTENANCE_SCOPES.filter(s => command.scopes.includes(s.value)).map(s => s.label).join(", ") + "."
          : "Tắt bảo trì cho tất cả khu vực đang áp dụng."}
        confirmLabel={command.enabled ? "Bật bảo trì" : "Tắt bảo trì"} onClose={() => setCommand(null)} onConfirm={apply} />}
    </Panel>
  );
}
