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
import { EMPTY_TEMPLATE_FORM, type TemplateForm } from "./types";

export default function TemplateCreateDialog({
  onClose,
  onDone,
}: {
  onClose: () => void;
  onDone: () => void;
}) {
  const [form, setForm] = useState<TemplateForm>(EMPTY_TEMPLATE_FORM);
  const [errors, setErrors] = useState<Partial<Record<keyof TemplateForm, string>>>({});
  const [apiError, setApiError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const updateForm = <K extends keyof TemplateForm>(key: K, value: TemplateForm[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  const submitCreate = async () => {
    if (busy) return;
    const validation: Partial<Record<keyof TemplateForm, string>> = {};
    if (!form.name.trim()) validation.name = "Vui lòng nhập tên mẫu.";
    let parsedData: unknown = null;
    if (!form.dataJson.trim()) {
      validation.dataJson = "Vui lòng nhập dữ liệu Puck (JSON có content và root).";
    } else {
      try {
        parsedData = JSON.parse(form.dataJson);
        if (!parsedData || typeof parsedData !== "object" || Array.isArray(parsedData)) {
          validation.dataJson = "Dữ liệu Puck phải là object JSON.";
        }
      } catch {
        validation.dataJson = "JSON không hợp lệ.";
      }
    }
    setErrors(validation);
    if (Object.keys(validation).length > 0) return;
    setBusy(true);
    setApiError(null);
    try {
      await api.post(superadminEndpoint("templates"), {
        name: form.name.trim(),
        slug: form.slug.trim() || undefined,
        industry: form.industry.trim() || undefined,
        description: form.description.trim() || undefined,
        data: parsedData,
      });
      toast.success("Đã tạo mẫu giao diện ở trạng thái bản nháp.");
      onDone();
    } catch (error: unknown) {
      const apiErrors = getApiFieldErrors(error);
      const mapped: Partial<Record<keyof TemplateForm, string>> = {};
      (["name", "slug", "industry", "description"] as const).forEach((field) => {
        const message = firstFieldError(apiErrors, field);
        if (message) mapped[field] = message;
      });
      const dataError = firstFieldError(apiErrors, "data");
      if (dataError) mapped.dataJson = dataError;
      setErrors(mapped);
      const message = describeMutationError(error, "Tạo mẫu thất bại.");
      setApiError(message);
      toast.error(message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title="Tạo mẫu giao diện" description="Mẫu mới ở trạng thái bản nháp. Dán dữ liệu Puck hợp lệ (JSON có `content` và `root`)." onClose={onClose} wide>
      <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="template-name" className={SA_LABEL}>Tên mẫu *</label>
            <input id="template-name" value={form.name} onChange={(event) => updateForm("name", event.target.value)} className={cn(SA_INPUT, "mt-1.5", SA_FOCUS)} />
            <FieldError id="template-name-error" message={errors.name} />
          </div>
          <div>
            <label htmlFor="template-slug" className={SA_LABEL}>Slug</label>
            <input id="template-slug" value={form.slug} onChange={(event) => updateForm("slug", event.target.value)} className={cn(SA_INPUT, "mt-1.5", SA_FOCUS)} placeholder="retail-modern" />
            <FieldError id="template-slug-error" message={errors.slug} />
          </div>
          <div>
            <label htmlFor="template-industry-new" className={SA_LABEL}>Ngành nghề</label>
            <input id="template-industry-new" value={form.industry} onChange={(event) => updateForm("industry", event.target.value)} className={cn(SA_INPUT, "mt-1.5", SA_FOCUS)} placeholder="Thời trang" />
            <FieldError id="template-industry-new-error" message={errors.industry} />
          </div>
          <div>
            <label htmlFor="template-description" className={SA_LABEL}>Mô tả</label>
            <input id="template-description" value={form.description} onChange={(event) => updateForm("description", event.target.value)} className={cn(SA_INPUT, "mt-1.5", SA_FOCUS)} />
            <FieldError id="template-description-error" message={errors.description} />
          </div>
        </div>
        <div>
          <label htmlFor="template-data" className={SA_LABEL}>Dữ liệu Puck (JSON) *</label>
          <textarea
            id="template-data"
            value={form.dataJson}
            onChange={(event) => updateForm("dataJson", event.target.value)}
            rows={10}
            placeholder={'{"pages":[{"slug":"home","title":"Trang chủ","page_type":"home","data":{"content":[],"root":{}}}]}'}
            className={cn(SA_INPUT, "mt-1.5 h-auto py-2 font-mono text-xs", SA_FOCUS)}
          />
          <FieldError id="template-data-error" message={errors.dataJson} />
        </div>
        {apiError ? <Notice tone="danger" role="alert">{apiError}</Notice> : null}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className={cn(SA_BTN_SECONDARY, SA_FOCUS)}>Hủy</button>
          <button type="button" onClick={() => void submitCreate()} disabled={busy} className={cn(SA_BTN, SA_FOCUS)}>
            {busy ? "Đang tạo…" : "Tạo mẫu"}
          </button>
        </div>
      </div>
    </Modal>
  );
}
