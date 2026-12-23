"use client";

import { useRef, useState } from "react";
import api from "@/lib/api";
import { toast } from "sonner";
import { DatePicker } from "@/components/ui/date-picker";
import { isValidWallClockDateTime, vnWallClockToUtcIso } from "@/lib/date-utils";
import {
  describeMutationError,
  firstFieldError,
  getApiFieldErrors,
} from "@/lib/superadmin/api";
import { superadminEndpoint } from "@/lib/superadmin/contract";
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
import { couponToForm, type CouponForm, type CouponItem } from "./types";

export default function CouponFormDialog({
  coupon,
  onClose,
  onDone,
}: {
  coupon: CouponItem | null;
  onClose: () => void;
  onDone: () => void;
}) {
  const [form, setForm] = useState<CouponForm>(() => couponToForm(coupon));
  const [errors, setErrors] = useState<Partial<Record<keyof CouponForm, string>>>({});
  const [apiError, setApiError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const startsInvalidRef = useRef(false);
  const expiresInvalidRef = useRef(false);
  const editing = coupon;

  const update = <K extends keyof CouponForm>(key: K, value: CouponForm[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  const validate = (): boolean => {
    const next: Partial<Record<keyof CouponForm, string>> = {};
    const code = form.code.trim().toUpperCase();
    if (!code) next.code = "Vui lòng nhập mã giảm giá.";
    else if (!/^[A-Z0-9_-]+$/.test(code)) next.code = "Mã chỉ gồm chữ, số, gạch ngang hoặc gạch dưới.";
    const value = Number(form.discountValue);
    if (!form.discountValue.trim() || !Number.isFinite(value) || value <= 0) {
      next.discountValue = "Giá trị giảm phải lớn hơn 0.";
    } else if (form.discountType === "percent" && value > 100) {
      next.discountValue = "Phần trăm giảm không vượt quá 100.";
    }
    if (form.maxUses.trim()) {
      const max = Number(form.maxUses);
      if (!Number.isInteger(max) || max < 1) next.maxUses = "Giới hạn lượt dùng phải là số nguyên dương.";
    }
    if (form.startsAt && !isValidWallClockDateTime(form.startsAt)) {
      next.startsAt = "Ngày giờ không hợp lệ.";
    }
    if (form.expiresAt && !isValidWallClockDateTime(form.expiresAt)) {
      next.expiresAt = "Ngày giờ không hợp lệ.";
    }
    if (form.expiresAt && form.startsAt && form.expiresAt <= form.startsAt) {
      next.expiresAt = "Thời điểm hết hạn phải sau thời điểm bắt đầu.";
    }
    setErrors(next);
    if (startsInvalidRef.current || expiresInvalidRef.current) return false;
    return Object.keys(next).length === 0;
  };

  const submit = async () => {
    if (saving) return;
    if (!validate()) return;
    setSaving(true);
    setApiError(null);
    const payload = {
      code: form.code.trim().toUpperCase(),
      discount_type: form.discountType,
      value: Number(form.discountValue),
      max_redemptions: form.maxUses.trim() ? Number(form.maxUses) : null,
      starts_at: vnWallClockToUtcIso(form.startsAt),
      expires_at: vnWallClockToUtcIso(form.expiresAt),
      is_active: form.isActive,
    };
    try {
      if (editing) {
        await api.put(superadminEndpoint("coupons", editing.id), payload);
        toast.success("Đã cập nhật mã giảm giá.");
      } else {
        await api.post(superadminEndpoint("coupons"), payload);
        toast.success("Đã tạo mã giảm giá.");
        setForm(couponToForm(null));
      }
      onDone();
    } catch (error: unknown) {
      const fieldErrors = getApiFieldErrors(error);
      const mapped: Partial<Record<keyof CouponForm, string>> = {};
      const mapping: Record<string, keyof CouponForm> = {
        code: "code",
        discount_type: "discountType",
        value: "discountValue",
        discount_value: "discountValue",
        max_redemptions: "maxUses",
        max_uses: "maxUses",
        starts_at: "startsAt",
        expires_at: "expiresAt",
        is_active: "isActive",
      };
      for (const [apiKey, formKey] of Object.entries(mapping)) {
        const msg = firstFieldError(fieldErrors, apiKey);
        if (msg) mapped[formKey] = msg;
      }
      setErrors(mapped);
      const message = describeMutationError(error, "Lưu mã giảm giá thất bại.");
      setApiError(message);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      title={editing ? "Chỉnh sửa mã giảm giá" : "Tạo mã giảm giá"}
      onClose={onClose}
      wide
    >
      <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="coupon-code" className={SA_LABEL}>Mã giảm giá *</label>
            <input
              id="coupon-code"
              value={form.code}
              onChange={(event) => update("code", event.target.value.toUpperCase())}
              aria-invalid={errors.code ? true : undefined}
              className={cn(SA_INPUT, "mt-1.5 font-mono", SA_FOCUS)}
              placeholder="WELCOME20"
            />
            <FieldError id="coupon-code-error" message={errors.code} />
          </div>
          <div>
            <label htmlFor="coupon-starts" className={SA_LABEL}>Bắt đầu hiệu lực</label>
            <DatePicker
              id="coupon-starts"
              mode="datetime"
              tone="superadmin"
              value={form.startsAt}
              onChange={(value) => update("startsAt", value)}
              error={errors.startsAt}
              errorId="coupon-starts-error"
              onInvalidChange={(invalid) => {
                startsInvalidRef.current = invalid;
              }}
              className="mt-1.5"
            />
          </div>
          <div>
            <label htmlFor="coupon-type" className={SA_LABEL}>Loại giảm</label>
            <select
              id="coupon-type"
              value={form.discountType}
              onChange={(event) => update("discountType", event.target.value)}
              className={cn(SA_SELECT, "mt-1.5", SA_FOCUS)}
            >
              <option value="percent">Phần trăm (%)</option>
              <option value="fixed">Số tiền cố định (VNĐ)</option>
            </select>
            <FieldError id="coupon-type-error" message={errors.discountType} />
          </div>
          <div>
            <label htmlFor="coupon-value" className={SA_LABEL}>Giá trị giảm *</label>
            <input
              id="coupon-value"
              type="number"
              min="0"
              value={form.discountValue}
              onChange={(event) => update("discountValue", event.target.value)}
              aria-invalid={errors.discountValue ? true : undefined}
              className={cn(SA_INPUT, "mt-1.5", SA_FOCUS)}
            />
            <FieldError id="coupon-value-error" message={errors.discountValue} />
          </div>
          <div>
            <label htmlFor="coupon-max-uses" className={SA_LABEL}>Giới hạn lượt dùng</label>
            <input
              id="coupon-max-uses"
              type="number"
              min="1"
              value={form.maxUses}
              onChange={(event) => update("maxUses", event.target.value)}
              aria-invalid={errors.maxUses ? true : undefined}
              className={cn(SA_INPUT, "mt-1.5", SA_FOCUS)}
              placeholder="Để trống = không giới hạn"
            />
            <FieldError id="coupon-max-uses-error" message={errors.maxUses} />
          </div>
          <div>
            <label htmlFor="coupon-expires" className={SA_LABEL}>Hết hạn</label>
            <DatePicker
              id="coupon-expires"
              mode="datetime"
              tone="superadmin"
              value={form.expiresAt}
              onChange={(value) => update("expiresAt", value)}
              error={errors.expiresAt}
              errorId="coupon-expires-error"
              onInvalidChange={(invalid) => {
                expiresInvalidRef.current = invalid;
              }}
              className="mt-1.5"
            />
          </div>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={form.isActive}
            onChange={(event) => update("isActive", event.target.checked)}
            className="h-4 w-4"
          />
          Kích hoạt mã giảm giá
        </label>
        {apiError ? (
          <div role="alert" className="rounded-lg border border-[color:var(--sa-danger)] p-3 text-sm text-[var(--sa-danger)]">
            {apiError}
          </div>
        ) : null}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className={cn(SA_BTN_SECONDARY, SA_FOCUS)}>
            Hủy
          </button>
          <button type="button" onClick={() => void submit()} disabled={saving} className={cn(SA_BTN, SA_FOCUS)}>
            {saving ? "Đang lưu…" : editing ? "Cập nhật mã" : "Tạo mã giảm giá"}
          </button>
        </div>
      </div>
    </Modal>
  );
}
