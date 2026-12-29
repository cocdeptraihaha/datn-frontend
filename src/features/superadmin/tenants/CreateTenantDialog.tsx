"use client";

import { useState } from "react";
import api from "@/lib/api";
import { toast } from "sonner";
import {
  buildTenantCreatePayload,
  createEmptyTenantForm,
  mapTenantCreateErrors,
  validateTenantCreate,
  type TenantCreateValues,
} from "@/lib/superadmin/tenant-form-schema";
import {
  describeMutationError,
  getApiFieldErrors,
} from "@/lib/superadmin/api";
import { superadminEndpoint } from "@/lib/superadmin/contract";
import { newIdempotencyKey } from "@/lib/superadmin/idempotency";
import {
  FieldError,
  Modal,
  SA_BTN,
  SA_BTN_SECONDARY,
  SA_FOCUS,
  SA_INPUT,
  SA_LABEL,
  SA_SELECT,
} from "@/components/superadmin/ui";
import { cn } from "@/lib/utils";
import type { PlanItem } from "./types";

export default function CreateTenantDialog({
  plans,
  plansLoading,
  plansError,
  onRetryPlans,
  onClose,
  onDone,
}: {
  plans: PlanItem[];
  plansLoading: boolean;
  plansError: boolean;
  onRetryPlans: () => void;
  onClose: () => void;
  onDone: () => void;
}) {
  const [values, setValues] = useState<TenantCreateValues>(createEmptyTenantForm);
  const [idempotencyKey] = useState(() => newIdempotencyKey("tenant"));
  const [errors, setErrors] = useState<Partial<Record<keyof TenantCreateValues, string>>>({});
  const [busy, setBusy] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);

  const updateField = <K extends keyof TenantCreateValues>(key: K, value: TenantCreateValues[K]) => {
    setValues((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  const handleCreate = async () => {
    if (busy || (values.planId && (plansLoading || plansError))) return;
    const validation = validateTenantCreate(values);
    if (values.planId && !plans.some((plan) => String(plan.id) === values.planId)) {
      validation.planId = "Gói dịch vụ không còn khả dụng. Vui lòng chọn lại.";
    }
    if (Object.keys(validation).length > 0) {
      setErrors(validation);
      return;
    }
    setBusy(true);
    setApiError(null);
    try {
      await api.post(superadminEndpoint("tenants"), buildTenantCreatePayload(values, idempotencyKey));
      toast.success("Đã tạo cửa hàng.");
      onDone();
    } catch (error: unknown) {
      const mapped = mapTenantCreateErrors(getApiFieldErrors(error));
      if (Object.keys(mapped).length > 0) setErrors(mapped);
      const message = describeMutationError(error, "Tạo cửa hàng thất bại.");
      setApiError(message);
      toast.error(message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      title="Tạo cửa hàng thủ công"
      description="Tạo cửa hàng cho chủ sở hữu đã chọn."
      onClose={onClose}
      wide
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void handleCreate();
        }}
        noValidate
        className="space-y-4"
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="create-store-name" className={SA_LABEL}>Tên cửa hàng *</label>
            <input
              id="create-store-name"
              type="text"
              value={values.storeName}
              onChange={(event) => updateField("storeName", event.target.value)}
              aria-invalid={errors.storeName ? true : undefined}
              aria-describedby={errors.storeName ? "create-store-name-error" : undefined}
              className={cn(SA_INPUT, "mt-1.5", SA_FOCUS)}
            />
            <FieldError id="create-store-name-error" message={errors.storeName} />
          </div>
          <div>
            <label htmlFor="create-owner-email" className={SA_LABEL}>Email chủ sở hữu *</label>
            <input
              id="create-owner-email"
              type="email"
              value={values.ownerEmail}
              onChange={(event) => updateField("ownerEmail", event.target.value)}
              aria-invalid={errors.ownerEmail ? true : undefined}
              aria-describedby={errors.ownerEmail ? "create-owner-email-error" : undefined}
              className={cn(SA_INPUT, "mt-1.5", SA_FOCUS)}
            />
            <FieldError id="create-owner-email-error" message={errors.ownerEmail} />
          </div>
          <div>
            <label htmlFor="create-plan" className={SA_LABEL}>Gói dịch vụ ban đầu</label>
            <select
              id="create-plan"
              disabled={plansLoading || plansError}
              value={values.planId}
              onChange={(event) => updateField("planId", event.target.value)}
              aria-invalid={errors.planId ? true : undefined}
              className={cn(SA_SELECT, "mt-1.5", SA_FOCUS)}
            >
              <option value="">Chưa gán gói</option>
              {plans.map((plan) => (
                <option key={plan.id} value={String(plan.id)}>
                  {plan.name}
                </option>
              ))}
            </select>
            <FieldError id="create-plan-error" message={errors.planId} />
            {plansLoading ? <p role="status" className="mt-1 text-xs">Đang cập nhật danh sách gói…</p> : null}
            {plansError ? <p role="alert" className="mt-1 text-xs">Không tải được danh sách gói. <button type="button" onClick={onRetryPlans}>Thử lại</button></p> : null}
          </div>
          <div>
            <label htmlFor="create-slug" className={SA_LABEL}>Slug cửa hàng *</label>
            <input
              id="create-slug"
              type="text"
              value={values.slug}
              onChange={(event) => updateField("slug", event.target.value)}
              aria-invalid={errors.slug ? true : undefined}
              aria-describedby={errors.slug ? "create-slug-error" : undefined}
              className={cn(SA_INPUT, "mt-1.5", SA_FOCUS)}
              placeholder="ten-cua-hang"
            />
            <FieldError id="create-slug-error" message={errors.slug} />
          </div>
        </div>
        {apiError ? <FieldError id="create-api-error" message={apiError} /> : null}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className={cn(SA_BTN_SECONDARY, SA_FOCUS)}>
            Hủy
          </button>
          <button type="submit" disabled={busy} className={cn(SA_BTN, SA_FOCUS)}>
            {busy ? "Đang tạo…" : "Tạo cửa hàng"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
