"use client";

import { useState } from "react";
import api from "@/lib/api";
import { toast } from "sonner";
import {
  describeMutationError,
  firstFieldError,
  getApiFieldErrors,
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
} from "@/components/superadmin/ui";
import { cn } from "@/lib/utils";
import { flagToForm, type FeatureFlag, type FlagForm } from "./types";

export default function FlagFormDialog({
  flag,
  onClose,
  onDone,
}: {
  flag: FeatureFlag | null;
  onClose: () => void;
  onDone: () => void;
}) {
  const editing = flag;
  const [form, setForm] = useState<FlagForm>(() => flagToForm(flag));
  const [errors, setErrors] = useState<Partial<Record<keyof FlagForm, string>>>({});
  const [apiError, setApiError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const update = <K extends keyof FlagForm>(key: K, value: FlagForm[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  const validate = (): boolean => {
    const next: Partial<Record<keyof FlagForm, string>> = {};
    if (!editing) {
      const key = form.key.trim();
      if (!key) next.key = "Vui lòng nhập khóa cờ.";
      else if (!/^[A-Za-z0-9_-]+$/.test(key)) {
        next.key = "Khóa chỉ gồm chữ, số, gạch dưới hoặc gạch ngang.";
      }
    }
    if (form.name.length > 255) next.name = "Tên tối đa 255 ký tự.";
    if (form.description.length > 1000) next.description = "Mô tả tối đa 1000 ký tự.";
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const submit = async () => {
    if (saving) return;
    if (!validate()) return;
    setSaving(true);
    setApiError(null);
    try {
      if (editing) {
        await api.put(superadminEndpoint("feature-flags", editing.id), {
          name: form.name.trim() || undefined,
          description: form.description.trim() || null,
          default_enabled: form.defaultEnabled,
          is_active: form.isActive,
        });
        toast.success("Đã cập nhật cờ tính năng.");
      } else {
        await api.post(superadminEndpoint("feature-flags"), {
          key: form.key.trim(),
          name: form.name.trim() || null,
          description: form.description.trim() || null,
          default_enabled: form.defaultEnabled,
          is_active: form.isActive,
        });
        toast.success("Đã tạo cờ tính năng.");
      }
      onDone();
    } catch (error: unknown) {
      const fieldErrors = getApiFieldErrors(error);
      const mapped: Partial<Record<keyof FlagForm, string>> = {};
      const map: Record<string, keyof FlagForm> = {
        key: "key",
        name: "name",
        description: "description",
        default_enabled: "defaultEnabled",
        is_active: "isActive",
      };
      for (const [apiKey, formKey] of Object.entries(map)) {
        const message = firstFieldError(fieldErrors, apiKey);
        if (message) mapped[formKey] = message;
      }
      setErrors(mapped);
      const message = describeMutationError(error, "Lưu cờ tính năng thất bại.");
      setApiError(message);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal title={editing ? "Chỉnh sửa cờ tính năng" : "Tạo cờ tính năng"} onClose={onClose} wide>
      <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="flag-key" className={SA_LABEL}>Khóa * {editing ? "(không đổi được)" : ""}</label>
            <input
              id="flag-key"
              value={form.key}
              onChange={(event) => update("key", event.target.value)}
              disabled={Boolean(editing)}
              className={cn(SA_INPUT, "mt-1.5 font-mono", SA_FOCUS)}
              placeholder="new_checkout"
            />
            <FieldError id="flag-key-error" message={errors.key} />
          </div>
          <div>
            <label htmlFor="flag-name" className={SA_LABEL}>Tên</label>
            <input id="flag-name" value={form.name} onChange={(event) => update("name", event.target.value)} className={cn(SA_INPUT, "mt-1.5", SA_FOCUS)} />
            <FieldError id="flag-name-error" message={errors.name} />
          </div>
        </div>
        <div>
          <label htmlFor="flag-description" className={SA_LABEL}>Mô tả</label>
          <textarea id="flag-description" value={form.description} onChange={(event) => update("description", event.target.value)} rows={2} className={cn(SA_INPUT, "mt-1.5 h-auto py-2", SA_FOCUS)} />
          <FieldError id="flag-description-error" message={errors.description} />
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={form.defaultEnabled} onChange={(event) => update("defaultEnabled", event.target.checked)} className="h-4 w-4" />
          Bật mặc định cho toàn nền tảng (khi cờ đang áp dụng)
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={form.isActive} onChange={(event) => update("isActive", event.target.checked)} className="h-4 w-4" />
          Cờ đang áp dụng (tắt để vô hiệu toàn bộ, bỏ qua mọi ngoại lệ)
        </label>
        {apiError ? <Notice tone="danger" role="alert">{apiError}</Notice> : null}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className={cn(SA_BTN_SECONDARY, SA_FOCUS)}>Hủy</button>
          <button type="button" onClick={() => void submit()} disabled={saving} className={cn(SA_BTN, SA_FOCUS)}>
            {saving ? "Đang lưu…" : editing ? "Cập nhật cờ" : "Tạo cờ"}
          </button>
        </div>
      </div>
    </Modal>
  );
}
