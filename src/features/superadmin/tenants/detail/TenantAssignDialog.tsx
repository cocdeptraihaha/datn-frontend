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
  plans: Array<{ id: number; name: string; price: number }>;
  activeSubscription: TenantSubscription | null;
  onClose: () => void;
  onDone: () => void;
}) {
  const currentPlanId = activeSubscription?.plan?.name
    ? plans.find((plan) => plan.name === activeSubscription.plan?.name)?.id
    : plans[0]?.id;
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
    defaultValues: { planId: currentPlanId ? String(currentPlanId) : "" },
    mode: "onTouched",
  });

  const handleAssign = async (values: SubscriptionAssignFormValues) => {
    if (busy) return;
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
    <Modal title="Gán / đổi gói dịch vụ" description={`Cửa hàng: ${displayName}`} onClose={onClose}>
      <form onSubmit={handleSubmit(handleAssign)} noValidate className="space-y-4">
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
            {plans.map((plan) => (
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
        <p className={cn("text-xs", SA_MUTED)}>
          Gói active hiện tại sẽ được thay bằng bản mới. Lịch sử gói cũ vẫn được giữ. Gửi lại cùng yêu cầu không tạo hai gói hiệu lực.
        </p>
        <div className="flex justify-end gap-2">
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
