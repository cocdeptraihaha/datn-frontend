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
  Notice,
  SA_BTN,
  SA_BTN_SECONDARY,
  SA_FOCUS,
  SA_INPUT,
  SA_LABEL,
} from "@/components/superadmin/ui";
import { cn } from "@/lib/utils";

export type AppItem = {
  id: number;
  name: string;
  client_id: string;
  scopes?: string | null;
  redirect_uri: string;
  is_active: boolean;
  installations_count?: number | null;
};

type AppFormState = {
  name: string;
  client_id: string;
  client_secret: string;
  scopes: string;
  redirect_uri: string;
  is_active: boolean;
};

type AppFieldErrors = Partial<Record<keyof AppFormState, string>>;

const emptyForm = (): AppFormState => ({
  name: "",
  client_id: "",
  client_secret: "",
  scopes: "",
  redirect_uri: "",
  is_active: true,
});

const formFromApp = (app: AppItem): AppFormState => ({
  name: app.name?.trim() ?? "",
  client_id: app.client_id?.trim() ?? "",
  client_secret: "",
  scopes: app.scopes ?? "",
  redirect_uri: app.redirect_uri?.trim() ?? "",
  is_active: Boolean(app.is_active),
});

export default function AppFormFields({
  mode,
  app,
  onClose,
  onSaved,
}: {
  mode: "create" | "edit";
  app: AppItem | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const isCreate = mode === "create";
  const [form, setForm] = useState<AppFormState>(() =>
    !isCreate && app ? formFromApp(app) : emptyForm(),
  );
  const [fieldErrors, setFieldErrors] = useState<AppFieldErrors>({});
  const [apiError, setApiError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const updateForm = <K extends keyof AppFormState>(key: K, value: AppFormState[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setFieldErrors((prev) => ({ ...prev, [key]: undefined }));
    setApiError(null);
  };

  const submitForm = async () => {
    if (saving) return;
    const errors: AppFieldErrors = {};
    const name = form.name.trim();
    const clientId = form.client_id.trim();
    const clientSecret = form.client_secret.trim();
    const redirectUri = form.redirect_uri.trim();

    if (!name) errors.name = "Vui lòng nhập tên ứng dụng.";
    if (!clientId) errors.client_id = "Vui lòng nhập client_id.";
    if (isCreate && !clientSecret) {
      errors.client_secret = "Vui lòng nhập client_secret.";
    }
    if (!redirectUri) {
      errors.redirect_uri = "Vui lòng nhập redirect_uri.";
    } else {
      try {
        new URL(redirectUri);
      } catch {
        errors.redirect_uri = "redirect_uri phải là URL hợp lệ (ví dụ https://app.example.com/callback).";
      }
    }
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    const payload: Record<string, unknown> = {
      name,
      client_id: clientId,
      scopes: form.scopes.trim() ? form.scopes.trim() : null,
      redirect_uri: redirectUri,
      is_active: form.is_active,
    };
    if (clientSecret) payload.client_secret = clientSecret;

    setSaving(true);
    setApiError(null);
    try {
      if (isCreate) {
        await api.post(superadminEndpoint("apps"), payload);
        toast.success("Đã tạo ứng dụng.");
      } else if (app) {
        await api.put(superadminEndpoint("apps", app.id), payload);
        toast.success("Đã cập nhật ứng dụng.");
      }
      onSaved();
      onClose();
    } catch (error: unknown) {
      const fieldErrorsFromApi = getApiFieldErrors(error);
      setFieldErrors({
        name: firstFieldError(fieldErrorsFromApi, "name"),
        client_id: firstFieldError(fieldErrorsFromApi, "client_id"),
        client_secret: firstFieldError(fieldErrorsFromApi, "client_secret"),
        scopes: firstFieldError(fieldErrorsFromApi, "scopes"),
        redirect_uri: firstFieldError(fieldErrorsFromApi, "redirect_uri"),
        is_active: firstFieldError(fieldErrorsFromApi, "is_active"),
      });
      const message = describeMutationError(error, "Không thể lưu ứng dụng.");
      setApiError(message);
      toast.error(message);
      console.error("[superadmin/apps] save error", getApiStatus(error) ?? "unknown");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="app-name" className={SA_LABEL}>
            Tên ứng dụng *
          </label>
          <input
            id="app-name"
            value={form.name}
            onChange={(event) => updateForm("name", event.target.value)}
            aria-invalid={fieldErrors.name ? true : undefined}
            className={cn(SA_INPUT, "mt-1.5", SA_FOCUS)}
          />
          <FieldError id="app-name-error" message={fieldErrors.name} />
        </div>
        <div>
          <label htmlFor="app-client-id" className={SA_LABEL}>
            client_id *
          </label>
          <input
            id="app-client-id"
            value={form.client_id}
            onChange={(event) => updateForm("client_id", event.target.value)}
            aria-invalid={fieldErrors.client_id ? true : undefined}
            className={cn(SA_INPUT, "mt-1.5 font-mono", SA_FOCUS)}
          />
          <FieldError id="app-client-id-error" message={fieldErrors.client_id} />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="app-client-secret" className={SA_LABEL}>
            {isCreate ? "client_secret *" : "client_secret mới (không bắt buộc)"}
          </label>
          <input
            id="app-client-secret"
            type="password"
            autoComplete="new-password"
            value={form.client_secret}
            onChange={(event) => updateForm("client_secret", event.target.value)}
            aria-invalid={fieldErrors.client_secret ? true : undefined}
            placeholder={isCreate ? "" : "Để trống để giữ nguyên client_secret hiện tại"}
            className={cn(SA_INPUT, "mt-1.5 font-mono", SA_FOCUS)}
          />
          <FieldError id="app-client-secret-error" message={fieldErrors.client_secret} />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="app-redirect-uri" className={SA_LABEL}>
            redirect_uri *
          </label>
          <input
            id="app-redirect-uri"
            value={form.redirect_uri}
            onChange={(event) => updateForm("redirect_uri", event.target.value)}
            aria-invalid={fieldErrors.redirect_uri ? true : undefined}
            placeholder="https://app.example.com/callback"
            className={cn(SA_INPUT, "mt-1.5 font-mono", SA_FOCUS)}
          />
          <FieldError id="app-redirect-uri-error" message={fieldErrors.redirect_uri} />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="app-scopes" className={SA_LABEL}>
            Scopes (không bắt buộc)
          </label>
          <textarea
            id="app-scopes"
            value={form.scopes}
            onChange={(event) => updateForm("scopes", event.target.value)}
            aria-invalid={fieldErrors.scopes ? true : undefined}
            rows={2}
            placeholder="orders.write products.read"
            className={cn(SA_INPUT, "mt-1.5 h-auto py-2 font-mono", SA_FOCUS)}
          />
          <FieldError id="app-scopes-error" message={fieldErrors.scopes} />
        </div>
      </div>
      <label className="flex items-center gap-2 text-sm font-medium">
        <input
          type="checkbox"
          checked={form.is_active}
          onChange={(event) => updateForm("is_active", event.target.checked)}
          className={cn("h-4 w-4 accent-[var(--sa-accent)]", SA_FOCUS)}
        />
        Đang bật (is_active)
      </label>
      {fieldErrors.is_active ? (
        <FieldError id="app-is-active-error" message={fieldErrors.is_active} />
      ) : null}
      {apiError ? (
        <Notice tone="danger" role="alert">
          {apiError}
        </Notice>
      ) : null}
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
          onClick={() => void submitForm()}
          disabled={saving}
          className={cn(SA_BTN, SA_FOCUS)}
        >
          {saving ? <Loader2 className="h-4 w-4 motion-safe:animate-spin" aria-hidden="true" /> : null}
          {saving ? "Đang lưu…" : isCreate ? "Tạo ứng dụng" : "Lưu thay đổi"}
        </button>
      </div>
    </div>
  );
}
