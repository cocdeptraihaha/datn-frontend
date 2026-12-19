"use client";

import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import api from "@/lib/api";
import { toast } from "sonner";
import FormFieldError from "@/components/admin/FormFieldError";
import {
  buildPlanPayload,
  createEmptyPlanForm,
  mapPlanApiErrors,
  planFormSchema,
  type PlanFormValues,
} from "@/lib/plan-form-schema";
import {
  describeMutationError,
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
import type { PlanItem } from "./types";

function defaultValuesFor(plan: PlanItem | null): PlanFormValues {
  if (!plan) return createEmptyPlanForm();
  return {
    name: plan.name,
    slug: plan.slug,
    price: String(plan.price ?? 0),
    interval: plan.interval === "year" ? "year" : "month",
    trialDays: String(plan.trial_days ?? 0),
    maxProducts: String(plan.limits?.max_products ?? 50),
    maxStorageMb: String(plan.limits?.max_storage_mb ?? 500),
    maxStaff: String(plan.limits?.max_staff ?? 5),
    maxDomains: String(plan.limits?.max_domains ?? 1),
    features: plan.features ? plan.features.join(", ") : "",
    isActive: plan.is_active,
  };
}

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
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<PlanFormValues>({
    resolver: zodResolver(planFormSchema),
    defaultValues: defaultValuesFor(plan),
    mode: "onTouched",
  });

  const onSubmit = async (values: PlanFormValues) => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    const payload = buildPlanPayload(values);
    try {
      if (plan) {
        await api.put(superadminEndpoint("plans", plan.id), payload);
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
      description="Cấu hình chi phí, thời hạn, giới hạn tài nguyên và quyền lợi cho cửa hàng."
      onClose={onClose}
      wide
    >
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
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
          <div>
            <label htmlFor="plan-price" className={SA_LABEL}>Giá (VNĐ) *</label>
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
            <label htmlFor="plan-interval" className={SA_LABEL}>Chu kỳ thanh toán</label>
            <select id="plan-interval" {...register("interval")} className={cn(SA_SELECT, "mt-1.5", SA_FOCUS)}>
              <option value="month">Hàng tháng (Month)</option>
              <option value="year">Hàng năm (Year)</option>
            </select>
            <FormFieldError id="plan-interval-error" message={errors.interval?.message} />
          </div>
          <div>
            <label htmlFor="plan-trial-days" className={SA_LABEL}>Thời gian dùng thử (ngày)</label>
            <input
              id="plan-trial-days"
              type="number"
              min="0"
              {...register("trialDays")}
              className={cn(SA_INPUT, "mt-1.5", SA_FOCUS)}
            />
            <FormFieldError id="plan-trial-days-error" message={errors.trialDays?.message} />
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label htmlFor="plan-max-products" className={SA_LABEL}>Max Sản phẩm</label>
            <input
              id="plan-max-products"
              type="number"
              min="0"
              aria-invalid={errors.maxProducts ? true : undefined}
              aria-describedby={errors.maxProducts ? "plan-max-products-error" : undefined}
              {...register("maxProducts")}
              className={cn(SA_INPUT, "mt-1.5", SA_FOCUS)}
            />
            <FormFieldError id="plan-max-products-error" message={errors.maxProducts?.message} />
          </div>
          <div>
            <label htmlFor="plan-max-storage" className={SA_LABEL}>Max Dung lượng (MB)</label>
            <input
              id="plan-max-storage"
              type="number"
              min="0"
              aria-invalid={errors.maxStorageMb ? true : undefined}
              aria-describedby={errors.maxStorageMb ? "plan-max-storage-error" : undefined}
              {...register("maxStorageMb")}
              className={cn(SA_INPUT, "mt-1.5", SA_FOCUS)}
            />
            <FormFieldError id="plan-max-storage-error" message={errors.maxStorageMb?.message} />
          </div>
          <div>
            <label htmlFor="plan-max-staff" className={SA_LABEL}>Max Nhân viên</label>
            <input id="plan-max-staff" type="number" min="0" {...register("maxStaff")} className={cn(SA_INPUT, "mt-1.5", SA_FOCUS)} />
            <FormFieldError id="plan-max-staff-error" message={errors.maxStaff?.message} />
          </div>
          <div>
            <label htmlFor="plan-max-domains" className={SA_LABEL}>Max Tên miền</label>
            <input id="plan-max-domains" type="number" min="0" {...register("maxDomains")} className={cn(SA_INPUT, "mt-1.5", SA_FOCUS)} />
            <FormFieldError id="plan-max-domains-error" message={errors.maxDomains?.message} />
          </div>
        </div>

        <div>
          <label htmlFor="plan-features" className={SA_LABEL}>Tính năng (cách nhau bằng dấu phẩy)</label>
          <input
            id="plan-features"
            type="text"
            {...register("features")}
            placeholder="custom_domain, payment_gateways, priority_support"
            className={cn(SA_INPUT, "mt-1.5", SA_FOCUS)}
          />
          <FormFieldError id="plan-features-error" message={errors.features?.message} />
        </div>

        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" {...register("isActive")} className="h-4 w-4" />
          Kích hoạt gói dịch vụ (cho phép cửa hàng đăng ký)
        </label>

        {Object.keys(errors).length > 0 ? (
          <FieldError id="plan-form-summary" message="Vui lòng kiểm tra lại các trường được đánh dấu." />
        ) : null}

        <div className="flex justify-end gap-2 border-t border-[var(--sa-border)] pt-4">
          <button type="button" onClick={onClose} className={cn(SA_BTN_SECONDARY, SA_FOCUS)}>
            Hủy
          </button>
          <button type="submit" disabled={isSubmitting} className={cn(SA_BTN, SA_FOCUS)}>
            {isSubmitting ? "Đang lưu…" : plan ? "Cập nhật gói" : "Tạo gói cước"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
