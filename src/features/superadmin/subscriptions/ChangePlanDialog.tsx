"use client";

import { useState } from "react";
import api from "@/lib/api";
import { toast } from "sonner";
import { describeMutationError } from "@/lib/superadmin/api";
import { superadminEndpoint } from "@/lib/superadmin/contract";
import { newIdempotencyKey } from "@/lib/superadmin/idempotency";
import {
  Modal,
  SA_BTN,
  SA_BTN_SECONDARY,
  SA_FOCUS,
  SA_SELECT,
} from "@/components/superadmin/ui";
import { cn } from "@/lib/utils";
import type { SubscriptionRow } from "./types";

export default function ChangePlanDialog({
  subscription,
  plans,
  onClose,
  onDone,
}: {
  subscription: SubscriptionRow;
  plans: Array<{ id: number; name: string }>;
  onClose: () => void;
  onDone: () => void;
}) {
  const [planId, setPlanId] = useState(
    subscription.plan ? String(subscription.plan.id) : plans[0]?.id ? String(plans[0].id) : "",
  );
  const [idempotencyKey] = useState(() => newIdempotencyKey("sub"));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    if (busy) return;
    if (!subscription.tenant?.id) {
      setError("Đăng ký chưa gắn cửa hàng nên không thể đổi gói.");
      return;
    }
    if (!/^[1-9]\d*$/.test(planId)) {
      setError("Vui lòng chọn gói dịch vụ.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await api.post(
        `${superadminEndpoint("tenants", subscription.tenant.id)}/subscription`,
        { plan_id: Number(planId), status: "active", idempotency_key: idempotencyKey || undefined },
      );
      toast.success("Đã đổi gói dịch vụ cho cửa hàng.");
      onDone();
    } catch (caught: unknown) {
      const message = describeMutationError(caught, "Đổi gói thất bại.");
      setError(message);
      toast.error(message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      title="Đổi gói dịch vụ"
      description={`Cửa hàng: ${subscription.tenant?.name || "Chưa gắn cửa hàng"}. Gói active hiện tại sẽ bị thay thế; lịch sử gói cũ được giữ.`}
      onClose={onClose}
    >
      <div className="space-y-4">
        <div>
          <label htmlFor="change-plan-select" className="block text-xs font-semibold uppercase tracking-wide text-[var(--sa-muted)]">
            Gói mới
          </label>
          <select
            id="change-plan-select"
            value={planId}
            onChange={(event) => setPlanId(event.target.value)}
            className={cn(SA_SELECT, "mt-1.5", SA_FOCUS)}
          >
            <option value="">-- Chọn gói --</option>
            {plans.map((plan) => (
              <option key={plan.id} value={String(plan.id)}>
                {plan.name}
              </option>
            ))}
          </select>
        </div>
        {error ? (
          <div role="alert" className="rounded-lg border border-[color:var(--sa-danger)] p-3 text-sm text-[var(--sa-danger)]">
            {error}
          </div>
        ) : null}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className={cn(SA_BTN_SECONDARY, SA_FOCUS)}>
            Hủy
          </button>
          <button type="button" onClick={() => void submit()} disabled={busy} className={cn(SA_BTN, SA_FOCUS)}>
            {busy ? "Đang lưu…" : "Xác nhận đổi gói"}
          </button>
        </div>
      </div>
    </Modal>
  );
}
