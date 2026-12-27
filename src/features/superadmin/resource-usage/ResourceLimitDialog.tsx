"use client";

import { useId, useState } from "react";
import api from "@/lib/api";
import { toast } from "sonner";
import { describeMutationError, firstFieldError, getApiFieldErrors } from "@/lib/superadmin/api";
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
import { COMMERCIAL_PLAN_LIMITS, formatPlanLimit, type CommercialResourceKey } from "@/lib/plan-entitlement-display";
import {
  buildOverrideChanges,
  createLimitForm,
  readLimit,
  readPlanLimit,
  readUsage,
  resourceReportActive,
  validateLimitForm,
  type LimitForm,
  type LimitMode,
  type LimitSelection,
  type ResourceRow,
} from "./types";

const QUOTA_UNIT = { products: " sản phẩm", staff: " người", storage_mb: " MB" } as const;
const MODE_OPTION =
  "flex min-h-10 items-center gap-2 rounded-lg border border-[var(--sa-border)] px-2.5 py-1.5 text-xs font-medium text-[var(--sa-text)] has-checked:border-[var(--sa-accent)] has-checked:bg-[var(--sa-panel)] has-disabled:cursor-not-allowed has-disabled:opacity-60";

export default function ResourceLimitDialog({ row, onClose, onDone }: {
  row: ResourceRow;
  onClose: () => void;
  onDone: () => void;
}) {
  const formId = useId();
  const [original] = useState<LimitForm>(() => createLimitForm(row));
  const [form, setForm] = useState<LimitForm>(() => createLimitForm(row));
  const [lastOverrideModes, setLastOverrideModes] = useState<Record<CommercialResourceKey, Exclude<LimitMode, "inherit">>>(() => ({
    products: original.products.mode === "unlimited" ? "unlimited" : "finite",
    staff: original.staff.mode === "unlimited" ? "unlimited" : "finite",
    storage_mb: original.storage_mb.mode === "unlimited" ? "unlimited" : "finite",
  }));
  const [errors, setErrors] = useState<Partial<Record<keyof LimitForm, string>>>({});
  const [apiError, setApiError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const hasOverrideData = row.report?.overrides !== undefined && row.report.overrides !== null;
  const active = resourceReportActive(row);
  const disabled = !hasOverrideData || saving;

  const update = (key: CommercialResourceKey, selection: LimitSelection) => {
    if (selection.mode !== "inherit") {
      const mode = selection.mode;
      setLastOverrideModes((prev) => ({ ...prev, [key]: mode }));
    }
    setForm((prev) => ({ ...prev, [key]: selection }));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
    setApiError(null);
  };
  const submit = async () => {
    if (saving || !hasOverrideData) return;
    const validation = validateLimitForm(form);
    setErrors(validation);
    if (Object.keys(validation).length > 0) return;
    const payload = buildOverrideChanges(original, form);
    if (!Object.keys(payload.limits).length && !payload.reset.length) {
      setApiError("Chưa thay đổi ngoại lệ hạn mức nào.");
      return;
    }
    const tenantId = String(row.tenant?.id ?? "");
    if (!tenantId) {
      setApiError("Không xác định được mã cửa hàng.");
      return;
    }
    setSaving(true);
    setApiError(null);
    try {
      await api.put(superadminEndpoint("tenants", tenantId) + "/limits", payload);
      toast.success("Đã cập nhật ngoại lệ hạn mức cho cửa hàng.");
      onDone();
    } catch (error: unknown) {
      const fieldErrors = getApiFieldErrors(error);
      const mapped: Partial<Record<keyof LimitForm, string>> = {};
      for (const { key, canonical } of COMMERCIAL_PLAN_LIMITS) {
        const message = firstFieldError(fieldErrors, "limits." + canonical) ??
          firstFieldError(fieldErrors, "limits." + key);
        if (message) mapped[key] = message;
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
      title="Hạn mức của cửa hàng"
      description={row.tenant?.name || row.tenant?.id || "Không rõ cửa hàng"}
      onClose={onClose}
      busy={saving}
      wide
    >
      <form
        noValidate
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        {!hasOverrideData ? (
          <Notice tone="warning">Chưa có dữ liệu ngoại lệ. Tải lại danh sách để chỉnh sửa.</Notice>
        ) : null}
        {active === false ? (
          <Notice tone="warning">Gói không có hiệu lực. Ngoại lệ không cấp thêm tài nguyên.</Notice>
        ) : null}
        <div className="space-y-3">
          {COMMERCIAL_PLAN_LIMITS.map(({ key, label }) => {
            const selection = form[key];
            const id = formId + "-limit-" + key;
            const unit = QUOTA_UNIT[key];
            const usage = readUsage(row, key);
            const planValue = active === false
              ? "Gói không hiệu lực"
              : formatPlanLimit(readPlanLimit(row, key), unit, "Chưa có dữ liệu");
            const effectiveValue = active === true
              ? formatPlanLimit(readLimit(row, key), unit, "Chưa có dữ liệu")
              : "Chưa áp dụng";
            return (
              <fieldset
                key={key}
                disabled={disabled}
                className="min-w-0 rounded-xl border border-[var(--sa-border)] bg-[var(--sa-panel-raised)] px-3 pb-3 sm:px-4"
              >
                <legend className="px-1.5 text-sm font-semibold text-[var(--sa-text)]">{label}</legend>
                <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
                  <dl className="grid grid-cols-3 gap-2 pt-1 text-xs">
                    <div>
                      <dt className={SA_MUTED}>Theo gói</dt>
                      <dd className="mt-0.5 break-words font-medium text-[var(--sa-text)]">{planValue}</dd>
                    </div>
                    <div>
                      <dt className={SA_MUTED}>Đang áp dụng</dt>
                      <dd className="mt-0.5 break-words font-medium text-[var(--sa-text)]">{effectiveValue}</dd>
                    </div>
                    <div>
                      <dt className={SA_MUTED}>Đã dùng</dt>
                      <dd className="mt-0.5 break-words font-medium text-[var(--sa-text)]">
                        {usage === null ? "Chưa có dữ liệu" : usage.toLocaleString("vi-VN") + unit}
                      </dd>
                    </div>
                  </dl>
                  <div className="min-w-0 space-y-2">
                    <div className="grid grid-cols-2 gap-2">
                      <label className={MODE_OPTION}>
                        <input
                          type="radio"
                          name={id + "-mode"}
                          checked={selection.mode === "inherit"}
                          onChange={() => update(key, { ...selection, mode: "inherit" })}
                          className={cn("size-4 shrink-0 accent-[var(--sa-accent)]", SA_FOCUS)}
                        />
                        Kế thừa gói
                      </label>
                      <label className={MODE_OPTION}>
                        <input
                          type="radio"
                          name={id + "-mode"}
                          checked={selection.mode !== "inherit"}
                          onChange={() => update(key, { ...selection, mode: lastOverrideModes[key] })}
                          className={cn("size-4 shrink-0 accent-[var(--sa-accent)]", SA_FOCUS)}
                        />
                        Đặt ngoại lệ
                      </label>
                    </div>
                    {selection.mode !== "inherit" ? (
                      <>
                        <label className="inline-flex min-h-8 items-center gap-2 text-xs font-medium text-[var(--sa-text)]">
                          <input
                            type="checkbox"
                            checked={selection.mode === "unlimited"}
                            onChange={(event) => update(key, {
                              ...selection, mode: event.target.checked ? "unlimited" : "finite",
                            })}
                            className={cn("size-4 shrink-0 rounded accent-[var(--sa-accent)]", SA_FOCUS)}
                          />
                          Không giới hạn
                        </label>
                        {selection.mode === "finite" ? (
                          <div>
                            <label htmlFor={id} className="mb-1 block text-xs font-medium text-[var(--sa-text)]">
                              Giới hạn tối đa ({unit.trim()})
                            </label>
                            <input
                              id={id}
                              type="number"
                              min="0"
                              step="1"
                              inputMode="numeric"
                              value={selection.value}
                              onChange={(event) => update(key, { ...selection, value: event.target.value })}
                              aria-invalid={errors[key] ? true : undefined}
                              aria-describedby={id + "-hint" + (errors[key] ? " " + id + "-error" : "")}
                              placeholder="Nhập hạn mức"
                              className={cn(SA_INPUT, SA_FOCUS)}
                            />
                            <p id={id + "-hint"} className={cn("mt-1 text-xs", SA_MUTED)}>0 = không cấp thêm.</p>
                          </div>
                        ) : null}
                      </>
                    ) : null}
                    <FieldError id={id + "-error"} message={errors[key]} />
                  </div>
                </div>
              </fieldset>
            );
          })}
        </div>
        <div>
          <label htmlFor={formId + "-reason"} className={SA_LABEL}>Lý do điều chỉnh <span aria-hidden="true">*</span></label>
          <textarea
            id={formId + "-reason"}
            value={form.reason}
            onChange={(event) => {
              setForm((prev) => ({ ...prev, reason: event.target.value }));
              setErrors((prev) => ({ ...prev, reason: undefined }));
              setApiError(null);
            }}
            rows={2}
            maxLength={500}
            disabled={disabled}
            aria-required="true"
            aria-invalid={errors.reason ? true : undefined}
            aria-describedby={errors.reason ? formId + "-reason-error" : undefined}
            className={cn(SA_INPUT, "mt-1.5 h-auto py-2", SA_FOCUS)}
          />
          <FieldError id={formId + "-reason-error"} message={errors.reason} />
        </div>
        {apiError ? <Notice tone="danger" role="alert">{apiError}</Notice> : null}
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" onClick={onClose} disabled={saving} className={cn(SA_BTN_SECONDARY, SA_FOCUS)}>Hủy</button>
          <button type="submit" disabled={disabled} className={cn(SA_BTN, SA_FOCUS)}>
            {saving ? "Đang lưu…" : "Lưu hạn mức"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
