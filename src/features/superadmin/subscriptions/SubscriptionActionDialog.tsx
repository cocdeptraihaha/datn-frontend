"use client";

import { useState } from "react";
import api from "@/lib/api";
import { toast } from "sonner";
import { describeMutationError } from "@/lib/superadmin/api";
import { superadminEndpoint } from "@/lib/superadmin/contract";
import { newIdempotencyKey } from "@/lib/superadmin/idempotency";
import { ConfirmDialog, SA_MUTED } from "@/components/superadmin/ui";
import { cn } from "@/lib/utils";
import type { SubscriptionRow } from "./types";

export type SubscriptionActionType = "renew" | "cancel" | "expire";

const ACTION_COPY = {
  renew: {
    title: "Gia hạn đăng ký",
    description: "Gia hạn thêm một chu kỳ tính từ ngày hết hạn hiện tại.",
    confirmLabel: "Gia hạn",
    tone: "primary" as const,
    placeholder: "Ghi chú gia hạn (không bắt buộc)",
    required: false,
  },
  cancel: {
    title: "Hủy đăng ký gói",
    description: "Đăng ký sẽ chuyển sang trạng thái đã hủy và không còn hiệu lực.",
    confirmLabel: "Hủy đăng ký",
    tone: "danger" as const,
    placeholder: "Lý do hủy (bắt buộc)",
    required: true,
  },
  expire: {
    title: "Cho đăng ký hết hạn",
    description: "Đăng ký sẽ được đánh dấu hết hạn ngay lập tức.",
    confirmLabel: "Cho hết hạn",
    tone: "danger" as const,
    placeholder: "Lý do (không bắt buộc)",
    required: false,
  },
} as const;

export default function SubscriptionActionDialog({
  type,
  subscription,
  onClose,
  onDone,
}: {
  type: SubscriptionActionType;
  subscription: SubscriptionRow;
  onClose: () => void;
  onDone: () => void;
}) {
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const copy = ACTION_COPY[type];

  const submit = async () => {
    if (busy) return;
    if (type === "cancel" && !reason.trim()) {
      setError("Vui lòng nhập lý do hủy đăng ký.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await api.post(
        `${superadminEndpoint("subscriptions", subscription.id)}/${type}`,
        type === "renew"
          ? { idempotency_key: newIdempotencyKey("renew") }
          : { reason: reason.trim() || undefined },
      );
      toast.success(
        type === "renew"
          ? "Đã gia hạn đăng ký."
          : type === "cancel"
            ? "Đã hủy đăng ký."
            : "Đã cho hết hạn đăng ký.",
      );
      onDone();
    } catch (caught: unknown) {
      const message = describeMutationError(caught, "Thao tác đăng ký thất bại.");
      setError(message);
      toast.error(message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <ConfirmDialog
      title={copy.title}
      description={`Đăng ký #${subscription.id} · ${subscription.tenant?.name || "Chưa gắn cửa hàng"}`}
      confirmLabel={copy.confirmLabel}
      tone={copy.tone}
      busy={busy}
      error={error}
      onCancel={onClose}
      onConfirm={() => void submit()}
    >
      <p className={cn("text-sm", SA_MUTED)}>{copy.description}</p>
      <div>
        <label htmlFor="subscription-action-reason" className="block text-xs font-semibold uppercase tracking-wide text-[var(--sa-muted)]">
          {copy.required ? "Lý do (bắt buộc)" : "Ghi chú (không bắt buộc)"}
        </label>
        <textarea
          id="subscription-action-reason"
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          rows={3}
          placeholder={copy.placeholder}
          className="mt-1.5 min-h-11 w-full rounded-lg border border-[var(--sa-border)] bg-[var(--sa-panel-raised)] px-3 py-2 text-sm text-[var(--sa-text)]"
        />
      </div>
    </ConfirmDialog>
  );
}
