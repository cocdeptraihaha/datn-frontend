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
import type { TenantSubscription } from "./types";

export default function TenantAssignDialog({
  tenantId,
  displayName,
  plans,
  activeSubscription,
  onClose,
  onDone,
}: {
  tenantId: string | number;
  displayName: string | null;
  plans: Array<{ id: number; name: string; price: number; is_active?: boolean }>;
  activeSubscription: TenantSubscription | null;
  onClose: () => void;
  onDone: () => void;
}) {
  const currentPlanId = activeSubscription?.plan_id ?? activeSubscription?.plan?.id;
  const availablePlans = plans.filter((plan) => plan.is_active !== false &&
    (!activeSubscription || String(plan.id) !== String(currentPlanId)));
  const action = activeSubscription ? "Đổi gói" : "Gán gói";
  const [assignStatus, setAssignStatus] = useState<"active" | "trialing">(
    (activeSubscription?.status ?? "").toLowerCase() === "trialing" ? "trialing" : "active",
  );
  const [idempotencyKey] = useState(() => newIdempotencyKey("sub"));
  const [busy, setBusy] = useState(false);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<SubscriptionAssignFormValues>({
    resolver: zodResolver(subscriptionAssignSchema),
    defaultValues: { planId: "" },
    mode: "onTouched",
  });

  const handleAssign = async (values: SubscriptionAssignFormValues) => {
    if (busy) return;
    if (!availablePlans.some((plan) => String(plan.id) === values.planId)) {
      setError("planId", { type: "validate", message: "Vui lòng chọn gói khác đang mở đăng ký." });
      return;
    }
    setBusy(true);
    try {
      await api.post(superadminEndpoint("tenants", String(tenantId)) + "/subscription", {
        ...buildSubscriptionAssignPayload(values),
        status: assignStatus,
        idempotency_key: idempotencyKey || undefined,
      });
      toast.success("Đã cập nhật gói dịch vụ.");
      onDone();
    } catch (error: unknown) {
      const fieldErrors = getApiFieldErrors(error);
      const planMessage = firstFieldError(fieldErrors, "plan_id");
      if (planMessage) setError("planId", { type: "server", message: planMessage });
      toast.error(describeMutationError(error, "Cập nhật gói thất bại."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title={`${action} dịch vụ`} description={`Cửa hàng: ${displayName}`} onClose={onClose}>
      <form onSubmit={handleSubmit(handleAssign)} noValidate className="space-y-4">
        {activeSubscription ? (
          <p className="text-sm">Gói hiện tại: <strong>{activeSubscription.plan?.name?.trim() || "Chưa rõ tên gói"}</strong></p>
        ) : null}
        <div>
          <label htmlFor="detail-assign-plan" className={SA_LABEL}>
            Chọn gói dịch vụ
          </label>
          <select
            id="detail-assign-plan"
            {...register("planId")}
            aria-invalid={errors.planId ? true : undefined}
            className={cn(SA_SELECT, "mt-1.5", SA_FOCUS)}
          >
            <option value="">-- Chọn gói --</option>
            {availablePlans.map((plan) => (
              <option key={plan.id} value={plan.id}>
                {plan.name} ({Number(plan.price).toLocaleString("vi-VN")} đ)
              </option>
            ))}
          </select>
          <FormFieldError id="detail-assign-plan-error" message={errors.planId?.message} />
        </div>
        <div>
          <label htmlFor="detail-assign-status" className={SA_LABEL}>Trạng thái đăng ký</label>
          <select
            id="detail-assign-status"
            value={assignStatus}
            onChange={(event) => setAssignStatus(event.target.value as "active" | "trialing")}
            className={cn(SA_SELECT, "mt-1.5", SA_FOCUS)}
          >
            <option value="active">Đang hiệu lực</option>
            <option value="trialing">Dùng thử</option>
          </select>
        </div>
        {activeSubscription ? (
          <p className={cn("text-xs", SA_MUTED)}>Gói mới thay thế gói hiện tại. Lịch sử gói cũ vẫn được giữ.</p>
        ) : null}
        {availablePlans.length === 0 ? (
          <p className={cn("text-xs", SA_MUTED)}>Không có gói khác đang mở đăng ký.</p>
        ) : null}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className={cn(SA_BTN_SECONDARY, SA_FOCUS)}>
            Hủy
          </button>
          <button type="submit" disabled={busy || availablePlans.length === 0} className={cn(SA_BTN, SA_FOCUS)}>
            {busy ? "Đang lưu…" : `Xác nhận ${action.toLowerCase()}`}
          </button>
        </div>
      </form>
    </Modal>
  );
}
