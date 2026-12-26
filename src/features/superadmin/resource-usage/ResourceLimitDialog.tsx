"use client";

import { useState } from "react";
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
  SA_SELECT,
  SA_MUTED,
} from "@/components/superadmin/ui";
import { cn } from "@/lib/utils";
import { COMMERCIAL_PLAN_LIMITS, formatPlanLimit, type CommercialResourceKey } from "@/lib/plan-entitlement-display";
import {
  buildOverrideChanges,
  createLimitForm,
  readLimit,
  readPlanLimit,
  readOverride,
  resourceReportActive,
  validateLimitForm,
  type LimitForm,
  type LimitSelection,
  type ResourceRow,
} from "./types";

export default function ResourceLimitDialog({ row, onClose, onDone }: {
  row: ResourceRow;
  onClose: () => void;
  onDone: () => void;
}) {
  const [original] = useState<LimitForm>(() => createLimitForm(row));
  const [form, setForm] = useState<LimitForm>(() => createLimitForm(row));
  const [errors, setErrors] = useState<Partial<Record<keyof LimitForm, string>>>({});
  const [apiError, setApiError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const hasOverrideData = row.report?.overrides !== undefined && row.report.overrides !== null;

  const update = (key: CommercialResourceKey, selection: LimitSelection) => {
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
      title="Điều chỉnh ngoại lệ hạn mức"
      description={"Cửa hàng: " + (row.tenant?.name || row.tenant?.id || "—") + ". Chỉ lưu các ngoại lệ được thay đổi."}
      onClose={onClose}
      wide
    >
      <div className="space-y-4">
        {!hasOverrideData ? (
          <Notice tone="warning">Chưa nhận được dữ liệu ngoại lệ hiện tại. Hãy tải lại danh sách thay vì tạo ngoại lệ dựa trên giá trị hiệu lực.</Notice>
        ) : null}
        {resourceReportActive(row) === false ? (
          <Notice tone="warning">Gói không còn hiệu lực. Ngoại lệ không cấp quyền sử dụng tài nguyên khi chưa có gói hợp lệ.</Notice>
        ) : null}
        <div className="grid gap-3 sm:grid-cols-3">
          {COMMERCIAL_PLAN_LIMITS.map((field) => {
            const { key, label, unit } = field;
            const selection = form[key];
            const id = "limit-" + key;
            const override = readOverride(row, key);
            const source = override === undefined ? "Theo gói" : "Ngoại lệ";
            const planValue = resourceReportActive(row) === false
              ? "Không có gói hiệu lực"
              : formatPlanLimit(readPlanLimit(row, key), unit, "Chưa xác minh");
            const effectiveValue = resourceReportActive(row) === true
              ? formatPlanLimit(readLimit(row, key), unit, "Chưa xác minh")
              : "Chưa áp dụng";
            return (
              <div key={key} className="min-w-0 space-y-2 rounded-xl border border-[var(--sa-border)] p-3">
                <label htmlFor={id + "-mode"} className={SA_LABEL}>{label}{unit ? " (MB)" : ""}</label>
                <dl className={cn("space-y-1 text-xs", SA_MUTED)}>
                  <div className="flex justify-between gap-2">
                    <dt>Hạn mức gói</dt>
                    <dd className="text-right">{planValue}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt>Hiệu lực ({source})</dt>
                    <dd className="text-right font-medium">{effectiveValue}</dd>
                  </div>
                </dl>
                <select
                  id={id + "-mode"}
                  value={selection.mode}
                  onChange={(event) => update(key, { ...selection, mode: event.target.value as LimitSelection["mode"] })}
                  disabled={!hasOverrideData || saving}
                  className={cn(SA_SELECT, SA_FOCUS)}
                >
                  <option value="inherit">Kế thừa gói (bỏ ngoại lệ)</option>
                  <option value="unlimited">Không giới hạn (ngoại lệ)</option>
                  <option value="finite">Giới hạn riêng (ngoại lệ)</option>
                </select>
                {selection.mode === "finite" ? (
                  <>
                    <label htmlFor={id} className={SA_LABEL}>Giá trị giới hạn</label>
                    <input
                      id={id}
                      type="number"
                      min="0"
                      step="1"
                      inputMode="numeric"
                      value={selection.value}
                      onChange={(event) => update(key, { ...selection, value: event.target.value })}
                      disabled={!hasOverrideData || saving}
                      aria-invalid={errors[key] ? true : undefined}
                      aria-describedby={errors[key] ? id + "-error" : undefined}
                      placeholder="Số nguyên không âm"
                      className={cn(SA_INPUT, SA_FOCUS)}
                    />
                    <p className={cn("text-xs", SA_MUTED)}>0 = không cấp thêm tài nguyên.</p>
                  </>
                ) : null}
                <FieldError id={id + "-error"} message={errors[key]} />
              </div>
            );
          })}
        </div>
        <p className={cn("text-xs", SA_MUTED)}>Database và tên miền chỉ theo dõi; các giá trị cũ không bị thay đổi tại đây.</p>
        <div>
          <label htmlFor="limit-reason" className={SA_LABEL}>Lý do ngoại lệ *</label>
          <textarea
            id="limit-reason"
            value={form.reason}
            onChange={(event) => {
              setForm((prev) => ({ ...prev, reason: event.target.value }));
              setErrors((prev) => ({ ...prev, reason: undefined }));
              setApiError(null);
            }}
            rows={2}
            maxLength={500}
            aria-invalid={errors.reason ? true : undefined}
            aria-describedby={errors.reason ? "limit-reason-error" : undefined}
            className={cn(SA_INPUT, "mt-1.5 h-auto py-2", SA_FOCUS)}
          />
          <FieldError id="limit-reason-error" message={errors.reason} />
        </div>
        {apiError ? <Notice tone="danger" role="alert">{apiError}</Notice> : null}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className={cn(SA_BTN_SECONDARY, SA_FOCUS)}>Hủy</button>
          <button type="button" onClick={() => void submit()} disabled={saving || !hasOverrideData} className={cn(SA_BTN, SA_FOCUS)}>
            {saving ? "Đang lưu…" : "Lưu hạn mức"}
          </button>
        </div>
      </div>
    </Modal>
  );
}
