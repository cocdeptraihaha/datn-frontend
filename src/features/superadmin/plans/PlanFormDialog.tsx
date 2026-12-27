"use client";

import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import api from "@/lib/api";
import { toast } from "sonner";
import FormFieldError from "@/components/admin/FormFieldError";
import {
  buildPlanPayload,
  planFormValuesFor,
  mapPlanApiErrors,
  planFormSchema,
  type PlanFormValues,
} from "@/lib/plan-form-schema";
import {
  describeMutationError,
  getApiFieldErrors,
} from "@/lib/superadmin/api";
import { superadminEndpoint } from "@/lib/superadmin/contract";
import { useSuperadminInvalidate } from "@/lib/superadmin-queries";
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
import { COMMERCIAL_PLAN_LIMITS, MONITORING_PLAN_LIMITS, PLAN_AI_FEATURES, formatPlanLimit, readPlanLimit } from "@/lib/plan-entitlement-display";
import type { PlanItem } from "./types";

const FORM_SECTION = "min-w-0 space-y-3 rounded-xl border border-[var(--sa-border)] p-3 sm:p-4";
const SECTION_TITLE = "px-1 text-sm font-semibold text-[var(--sa-text)]";
const GRID_LABEL = cn(SA_LABEL, "sm:flex sm:min-h-8 sm:items-end");

export default function PlanFormDialog({
  plan,
  onClose,
  onDone,
}: {
  plan: PlanItem | null;
  onClose: () => void;
  onDone: () => void;
}) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const invalidateSuperadmin = useSuperadminInvalidate();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<PlanFormValues>({
    resolver: zodResolver(planFormSchema),
    defaultValues: planFormValuesFor(plan),
    mode: "onTouched",
  });

  const onSubmit = async (values: PlanFormValues) => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    const payload = buildPlanPayload(values, plan);
    try {
      if (plan) {
        await api.put(superadminEndpoint("plans", plan.id), payload);
        invalidateSuperadmin("resources");
        toast.success("Cập nhật gói cước thành công.");
      } else {
        await api.post(superadminEndpoint("plans"), payload);
        toast.success("Tạo gói cước SaaS mới thành công.");
      }
      onDone();
    } catch (error: unknown) {
      const data = getApiFieldErrors(error);
      const mapped = mapPlanApiErrors(data);
      for (const [field, message] of Object.entries(mapped.fields)) {
        setError(field as keyof PlanFormValues, { type: "server", message });
      }
      const message = describeMutationError(
        error,
        mapped.unmapped[0] ||
          (Object.keys(mapped.fields).length > 0
            ? "Vui lòng kiểm tra lại các trường được đánh dấu."
            : "Lỗi lưu gói cước."),
      );
      toast.error(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      title={plan ? "Chỉnh Sửa Gói Cước" : "Tạo Gói Cước SaaS Mới"}
      onClose={onClose}
      wide
    >
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="grid gap-4">
        <fieldset className={FORM_SECTION}>
          <legend className={SECTION_TITLE}>Thông tin gói</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="plan-name" className={SA_LABEL}>Tên gói cước *</label>
              <input
                id="plan-name"
                type="text"
                aria-invalid={errors.name ? true : undefined}
                aria-describedby={errors.name ? "plan-name-error" : undefined}
                {...register("name")}
                placeholder="VD: Pro Merchant"
                className={cn(SA_INPUT, "mt-1.5", SA_FOCUS)}
              />
              <FormFieldError id="plan-name-error" message={errors.name?.message} />
            </div>
            <div>
              <label htmlFor="plan-slug" className={SA_LABEL}>Slug định danh</label>
              <input
                id="plan-slug"
                type="text"
                aria-invalid={errors.slug ? true : undefined}
                aria-describedby={errors.slug ? "plan-slug-error" : undefined}
                {...register("slug")}
                placeholder="pro-merchant"
                className={cn(SA_INPUT, "mt-1.5", SA_FOCUS)}
              />
              <FormFieldError id="plan-slug-error" message={errors.slug?.message} />
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label htmlFor="plan-price" className={GRID_LABEL}>Giá (VNĐ) *</label>
              <input
                id="plan-price"
                type="number"
                min="0"
                aria-invalid={errors.price ? true : undefined}
                aria-describedby={errors.price ? "plan-price-error" : undefined}
                {...register("price")}
                className={cn(SA_INPUT, "mt-1.5", SA_FOCUS)}
              />
              <FormFieldError id="plan-price-error" message={errors.price?.message} />
            </div>
            <div>
              <label htmlFor="plan-interval" className={GRID_LABEL}>Chu kỳ thanh toán</label>
              <select id="plan-interval" {...register("interval")} className={cn(SA_SELECT, "mt-1.5", SA_FOCUS)}>
                <option value="month">Hàng tháng (Month)</option>
                <option value="year">Hàng năm (Year)</option>
              </select>
              <FormFieldError id="plan-interval-error" message={errors.interval?.message} />
            </div>
            <div>
              <label htmlFor="plan-trial-days" className={GRID_LABEL}>Thời gian dùng thử (ngày)</label>
              <input
                id="plan-trial-days"
                type="number"
                min="0"
                max="365"
                step="1"
                aria-invalid={errors.trialDays ? true : undefined}
                aria-describedby={errors.trialDays ? "plan-trial-days-error plan-trial-help" : "plan-trial-help"}
                {...register("trialDays")}
                className={cn(SA_INPUT, "mt-1.5", SA_FOCUS)}
              />
              <FormFieldError id="plan-trial-days-error" message={errors.trialDays?.message} />
              <p className="mt-1 text-xs text-[var(--sa-muted)]" id="plan-trial-help">0: dùng mặc định.</p>
            </div>
          </div>
        </fieldset>

        <fieldset className={FORM_SECTION} aria-describedby="plan-limits-help">
          <legend className={SECTION_TITLE}>Hạn mức</legend>
          <p id="plan-limits-help" className="text-xs text-[var(--sa-muted)]">
            Trống: không giới hạn · 0: không cấp thêm
          </p>
          <div className="grid gap-3 sm:grid-cols-3">
            {COMMERCIAL_PLAN_LIMITS.map((field) => {
              const id = "plan-limit-" + field.key;
              const error = errors[field.formKey];
              return (
                <div key={field.key} className="min-w-0">
                  <label htmlFor={id} className={GRID_LABEL}>{field.label} tối đa{field.unit ? " (MB)" : ""}</label>
                  <input
                    id={id}
                    type="number"
                    min="0"
                    max="2147483647"
                    step="1"
                    inputMode="numeric"
                    placeholder="Không giới hạn"
                    aria-invalid={error ? true : undefined}
                    aria-describedby={error ? id + "-error" : undefined}
                    {...register(field.formKey)}
                    className={cn(SA_INPUT, "mt-1.5", SA_FOCUS)}
                  />
                  <FormFieldError id={id + "-error"} message={error?.message} />
                </div>
              );
            })}
          </div>
          {plan ? (
            <dl className="grid gap-2 text-xs sm:grid-cols-2">
              {MONITORING_PLAN_LIMITS.filter((field) => readPlanLimit(plan.limits, field.key) !== undefined).map((field) => (
                <div key={field.key} className="flex justify-between gap-2 border-t border-[var(--sa-border)] pt-2">
                  <dt className="text-[var(--sa-muted)]">{field.label} (giá trị cũ, chỉ theo dõi)</dt>
                  <dd>{formatPlanLimit(readPlanLimit(plan.limits, field.key), field.unit)}</dd>
                </div>
              ))}
            </dl>
          ) : null}
        </fieldset>

        <fieldset className={FORM_SECTION}>
          <legend className={SECTION_TITLE}>Quyền sử dụng AI</legend>
          <div className="grid gap-3 sm:grid-cols-3">
            {PLAN_AI_FEATURES.map(({ key, label }) => (
              <div key={key}>
                <label htmlFor={"plan-" + key} className={GRID_LABEL}>{label}</label>
                <select
                  id={"plan-" + key}
                  {...register(key)}
                  aria-invalid={errors[key] ? true : undefined}
                  aria-describedby={errors[key] ? "plan-" + key + "-error" : undefined}
                  className={cn(SA_SELECT, "mt-1.5", SA_FOCUS)}
                >
                  <option value="default">Mặc định (bật)</option>
                  <option value="enabled">Bật</option>
                  <option value="disabled">Tắt</option>
                </select>
                <FormFieldError id={"plan-" + key + "-error"} message={errors[key]?.message} />
              </div>
            ))}
          </div>
          <p className="text-xs text-[var(--sa-muted)]">
            Còn phụ thuộc quyền người dùng và cài đặt AI của cửa hàng.
          </p>
        </fieldset>

        <fieldset className={FORM_SECTION}>
          <legend className={SECTION_TITLE}>Hiển thị và đăng ký</legend>
          <div>
            <label htmlFor="plan-features" className={SA_LABEL}>Mô tả quyền lợi (mỗi dòng một mục)</label>
            <textarea
              id="plan-features"
              rows={3}
              {...register("features")}
              placeholder="Ví dụ: Hỗ trợ kỹ thuật qua email"
              className={cn(SA_INPUT, "mt-1.5 resize-y py-2", SA_FOCUS)}
            />
            <p className="mt-1 text-xs text-[var(--sa-muted)]">Mô tả hiển thị.</p>
            <FormFieldError id="plan-features-error" message={errors.features?.message} />
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" {...register("isActive")} className="h-4 w-4 shrink-0" />
            Cho phép đăng ký gói
          </label>
        </fieldset>

        {Object.keys(errors).length > 0 ? (
          <FieldError id="plan-form-summary" message="Vui lòng kiểm tra lại các trường được đánh dấu." />
        ) : null}

        <div className="grid grid-cols-2 gap-2 border-t border-[var(--sa-border)] pt-3 sm:flex sm:justify-end">
          <button type="button" onClick={onClose} className={cn(SA_BTN_SECONDARY, "justify-center", SA_FOCUS)}>
            Hủy
          </button>
          <button type="submit" disabled={isSubmitting} className={cn(SA_BTN, "justify-center", SA_FOCUS)}>
            {isSubmitting ? "Đang lưu…" : plan ? "Cập nhật gói" : "Tạo gói cước"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
