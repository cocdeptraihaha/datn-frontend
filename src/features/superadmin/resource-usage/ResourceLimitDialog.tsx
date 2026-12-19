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
import { readLimit, type LimitForm, type ResourceRow } from "./types";

export default function ResourceLimitDialog({
  row,
  onClose,
  onDone,
}: {
  row: ResourceRow;
  onClose: () => void;
  onDone: () => void;
}) {
  const [form, setForm] = useState<LimitForm>(() => ({
    maxProducts: readLimit(row, "products")?.toString() ?? "",
    maxStaff: readLimit(row, "staff")?.toString() ?? "",
    maxStorageMb: readLimit(row, "storage_mb")?.toString() ?? "",
    maxDomains: readLimit(row, "domains")?.toString() ?? "",
    reason: "",
  }));
  const [errors, setErrors] = useState<Partial<Record<keyof LimitForm, string>>>({});
  const [apiError, setApiError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const update = <K extends keyof LimitForm>(key: K, value: LimitForm[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  const validate = (): boolean => {
    const next: Partial<Record<keyof LimitForm, string>> = {};
    let hasValue = false;
    (["maxProducts", "maxStaff", "maxStorageMb", "maxDomains"] as const).forEach((field) => {
      const raw = form[field].trim();
      if (!raw) return;
      hasValue = true;
      const value = Number(raw);
      if (!Number.isInteger(value) || value < 0) next[field] = "Hạn mức phải là số nguyên không âm.";
    });
    if (!hasValue) {
      next.maxProducts = "Nhập ít nhất một hạn mức muốn ghi đè (để trống = giữ nguyên).";
    }
    if (!form.reason.trim()) next.reason = "Vui lòng nhập lý do điều chỉnh ngoại lệ.";
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const parseLimit = (raw: string): number | undefined => {
    const trimmed = raw.trim();
    return trimmed ? Number(trimmed) : undefined;
  };

  const submit = async () => {
    if (saving) return;
    if (!validate()) return;
    const tenantId = String(row.tenant?.id ?? "");
    if (!tenantId) {
      setApiError("Không xác định được mã cửa hàng.");
      return;
    }
    setSaving(true);
    setApiError(null);
    const limits: Record<string, number> = {};
    const maxProducts = parseLimit(form.maxProducts);
    const maxStaff = parseLimit(form.maxStaff);
    const maxStorageMb = parseLimit(form.maxStorageMb);
    const maxDomains = parseLimit(form.maxDomains);
    if (maxProducts !== undefined) limits.max_products = maxProducts;
    if (maxStaff !== undefined) limits.max_staff = maxStaff;
    if (maxStorageMb !== undefined) limits.max_storage_mb = maxStorageMb;
    if (maxDomains !== undefined) limits.max_domains = maxDomains;
    try {
      await api.put(`${superadminEndpoint("tenants", tenantId)}/limits`, {
        limits,
        reason: form.reason.trim(),
      });
      toast.success("Đã cập nhật ngoại lệ hạn mức cho cửa hàng.");
      onDone();
    } catch (error: unknown) {
      const fieldErrors = getApiFieldErrors(error);
      const mapping: Array<[string[], keyof LimitForm]> = [
        [["limits.max_products", "limits.products", "max_products", "products"], "maxProducts"],
        [["limits.max_staff", "limits.staff", "max_staff", "staff"], "maxStaff"],
        [["limits.max_storage_mb", "limits.storage_mb", "max_storage_mb", "storage_mb"], "maxStorageMb"],
        [["limits.max_domains", "limits.domains", "max_domains", "domains"], "maxDomains"],
      ];
      const mapped: Partial<Record<keyof LimitForm, string>> = {};
      for (const [keys, formKey] of mapping) {
        for (const key of keys) {
          const message = firstFieldError(fieldErrors, key);
          if (message) {
            mapped[formKey] = message;
            break;
          }
        }
      }
      const reasonErr = firstFieldError(fieldErrors, "reason");
      if (reasonErr) mapped.reason = reasonErr;
      setErrors(mapped);
      const message = describeMutationError(error, "Cập nhật hạn mức thất bại.");
      setApiError(message);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      title="Điều chỉnh ngoại lệ hạn mức"
      description={`Cửa hàng: ${row.tenant?.name || row.tenant?.id || "—"}. Để trống một trường để giữ nguyên hạn mức hiện tại.`}
      onClose={onClose}
      wide
    >
      <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label htmlFor="limit-products" className={SA_LABEL}>Max sản phẩm</label>
            <input id="limit-products" type="number" min="0" value={form.maxProducts} onChange={(event) => update("maxProducts", event.target.value)} className={cn(SA_INPUT, "mt-1.5", SA_FOCUS)} />
            <FieldError id="limit-products-error" message={errors.maxProducts} />
          </div>
          <div>
            <label htmlFor="limit-staff" className={SA_LABEL}>Max nhân viên</label>
            <input id="limit-staff" type="number" min="0" value={form.maxStaff} onChange={(event) => update("maxStaff", event.target.value)} className={cn(SA_INPUT, "mt-1.5", SA_FOCUS)} />
            <FieldError id="limit-staff-error" message={errors.maxStaff} />
          </div>
          <div>
            <label htmlFor="limit-storage" className={SA_LABEL}>Max storage (MB)</label>
            <input id="limit-storage" type="number" min="0" value={form.maxStorageMb} onChange={(event) => update("maxStorageMb", event.target.value)} className={cn(SA_INPUT, "mt-1.5", SA_FOCUS)} />
            <FieldError id="limit-storage-error" message={errors.maxStorageMb} />
          </div>
          <div>
            <label htmlFor="limit-domains" className={SA_LABEL}>Max tên miền</label>
            <input id="limit-domains" type="number" min="0" value={form.maxDomains} onChange={(event) => update("maxDomains", event.target.value)} className={cn(SA_INPUT, "mt-1.5", SA_FOCUS)} />
            <FieldError id="limit-domains-error" message={errors.maxDomains} />
          </div>
        </div>
        <div>
          <label htmlFor="limit-reason" className={SA_LABEL}>Lý do ngoại lệ *</label>
          <textarea id="limit-reason" value={form.reason} onChange={(event) => update("reason", event.target.value)} rows={2} className={cn(SA_INPUT, "mt-1.5 h-auto py-2", SA_FOCUS)} />
          <FieldError id="limit-reason-error" message={errors.reason} />
        </div>
        {apiError ? <Notice tone="danger" role="alert">{apiError}</Notice> : null}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className={cn(SA_BTN_SECONDARY, SA_FOCUS)}>Hủy</button>
          <button type="button" onClick={() => void submit()} disabled={saving} className={cn(SA_BTN, SA_FOCUS)}>
            {saving ? "Đang lưu…" : "Lưu hạn mức"}
          </button>
        </div>
      </div>
    </Modal>
  );
}
