"use client";

import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import api from "@/lib/api";
import { toast } from "sonner";
import FormFieldError from "@/components/admin/FormFieldError";
import {
  buildSubscriptionAssignPayload,
  subscriptionAssignSchema,
  type SubscriptionAssignFormValues,
} from "@/lib/subscription-form-schema";
import {
  describeMutationError,
  firstFieldError,
  getApiFieldErrors,
} from "@/lib/superadmin/api";
import { superadminEndpoint } from "@/lib/superadmin/contract";
import { newIdempotencyKey } from "@/lib/superadmin/idempotency";
import {
  Modal,
  SA_BTN,
  SA_BTN_SECONDARY,
  SA_FOCUS,
  SA_LABEL,
  SA_MUTED,
  SA_SELECT,
} from "@/components/superadmin/ui";
import { cn } from "@/lib/utils";
import { tenantLabel, type PlanItem, type TenantItem } from "./types";

export default function AssignSubscriptionDialog({
  tenant,
  plans,
  onClose,
  onDone,
}: {
  tenant: TenantItem;
  plans: PlanItem[];
  onClose: () => void;
  onDone: () => void;
}) {
  const [idempotencyKey] = useState(() => newIdempotencyKey("sub"));
  const [busy, setBusy] = useState(false);
  const initialPlan = tenant.active_subscription?.plan_id ?? plans[0]?.id ?? "";

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<SubscriptionAssignFormValues>({
    resolver: zodResolver(subscriptionAssignSchema),
    defaultValues: { planId: initialPlan ? String(initialPlan) : "" },
    mode: "onTouched",
  });

  const handleAssignSubscription = async (values: SubscriptionAssignFormValues) => {
    if (busy) return;
    setBusy(true);
    try {
      await api.post(superadminEndpoint("tenants", tenant.id) + "/subscription", {
        ...buildSubscriptionAssignPayload(values),
        idempotency_key: idempotencyKey || undefined,
      });
      toast.success("Đã gán gói cước cho cửa hàng thành công.");
      onDone();
    } catch (error: unknown) {
      const data = getApiFieldErrors(error);
      const planMessage = firstFieldError(data, "plan_id");
      if (planMessage) setError("planId", { type: "server", message: planMessage });
      toast.error(describeMutationError(error, "Gán gói cước thất bại."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      title="Gán Gói Cước SaaS"
      description={`Cập nhật gói cước dịch vụ cho cửa hàng ${tenantLabel(tenant)}.`}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit(handleAssignSubscription)} noValidate className="space-y-4">
        <div>
          <label htmlFor="assign-plan" className={SA_LABEL}>
            Chọn Gói Dịch Vụ
          </label>
          <select
            id="assign-plan"
            aria-invalid={errors.planId ? true : undefined}
            aria-describedby={errors.planId ? "assign-plan-error" : undefined}
            {...register("planId")}
            className={cn(SA_SELECT, "mt-1.5", SA_FOCUS)}
          >
            <option value="">-- Chọn gói --</option>
            {plans.map((plan) => (
              <option key={plan.id} value={plan.id}>
                {plan.name} ({Number(plan.price).toLocaleString("vi-VN")} đ)
              </option>
            ))}
          </select>
          <FormFieldError id="assign-plan-error" message={errors.planId?.message} />
        </div>
        {plans.length === 0 ? (
          <p className={cn("text-xs", SA_MUTED)}>
            Chưa có gói dịch vụ nào trong API. Tạo gói trước khi gán.
          </p>
        ) : null}
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className={cn(SA_BTN_SECONDARY, SA_FOCUS)}>
            Hủy
          </button>
          <button type="submit" disabled={busy} className={cn(SA_BTN, SA_FOCUS)}>
            {busy ? "Đang lưu…" : "Xác nhận gán gói"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
