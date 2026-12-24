"use client";

import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { buttonPrimary, buttonSecondary } from "./subscription-utils";

export default function MerchantRenewalReminderSection({
  enabled,
  canManage,
  subscriptionId,
  pending,
  error,
  onConfirm,
}: {
  enabled: boolean;
  canManage: boolean;
  subscriptionId: number | null;
  pending: boolean;
  error: string | null;
  onConfirm: (enabled: boolean) => Promise<void> | void;
}) {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [targetEnabled, setTargetEnabled] = useState(false);

  if (!canManage) return null;

  const disabled = pending || subscriptionId === null;
  const openDialog = () => {
    if (disabled) return;
    setTargetEnabled(!enabled);
    setDialogOpen(true);
  };
  const handleOpenChange = (open: boolean) => {
    if (pending) return;
    setDialogOpen(open);
  };
  const handleConfirm = async () => {
    if (pending || subscriptionId === null) return;
    await onConfirm(targetEnabled);
    setDialogOpen(false);
  };
  return (
    <div className="mt-6 border-t border-[var(--app-border)] pt-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h3
            id="renewal-reminder-heading"
            className="text-sm font-semibold text-[var(--app-card-foreground)]"
          >
            Nhắc nhở gia hạn
          </h3>
          <p
            id="renewal-reminder-description"
            className="mt-1 max-w-2xl text-sm text-[var(--app-muted-foreground)]"
          >
            Khi bật, hệ thống gửi nhắc nhở trước khi gói cước trả phí hết hạn
            vào các mốc 7 ngày, 3 ngày và 1 ngày. Hệ thống không tự tạo hóa đơn
            hay tự động trừ tiền.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-sm font-medium text-[var(--app-card-foreground)]">
            {enabled ? "Đang bật" : "Đang tắt"}
          </span>
          <button
            type="button"
            role="switch"
            aria-checked={enabled}
            aria-labelledby="renewal-reminder-switch-label"
            aria-describedby="renewal-reminder-description"
            aria-busy={pending}
            disabled={disabled}
            onClick={openDialog}
            className={cn(
              "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60",
              enabled
                ? "border-[var(--app-primary)] bg-[var(--app-primary)]"
                : "border-[var(--app-border)] bg-[var(--app-muted)]",
            )}
          >
            <span className="sr-only" id="renewal-reminder-switch-label">
              Nhắc nhở gia hạn
            </span>
            <span
              aria-hidden="true"
              className={cn(
                "pointer-events-none inline-block h-5 w-5 transform rounded-full bg-[var(--app-card)] shadow transition-transform",
                enabled ? "translate-x-5" : "translate-x-0.5",
              )}
            />
          </button>
        </div>
      </div>
      {pending ? (
        <p
          role="status"
          className="mt-3 text-xs text-[var(--app-muted-foreground)]"
        >
          Đang cập nhật nhắc nhở gia hạn…
        </p>
      ) : null}

      {error ? (
        <p role="alert" className="mt-3 text-sm text-[var(--app-danger)]">
          {error}
        </p>
      ) : null}

      <Dialog open={dialogOpen} onOpenChange={handleOpenChange}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {targetEnabled
                ? "Bật nhắc nhở gia hạn?"
                : "Tắt nhắc nhở gia hạn?"}
            </DialogTitle>
            <DialogDescription>
              {targetEnabled
                ? "Khi bật, hệ thống sẽ gửi nhắc nhở gia hạn trước khi gói cước hết hạn vào các mốc 7 ngày, 3 ngày và 1 ngày. Hệ thống không tự tạo hóa đơn hay tự động trừ tiền."
                : "Khi tắt, hệ thống sẽ ngừng gửi nhắc nhở gia hạn trong tương lai. Các hóa đơn đã tạo trước đó vẫn được giữ nguyên và không bị hủy."}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <button
              type="button"
              onClick={() => handleOpenChange(false)}
              disabled={pending}
              className={buttonSecondary}
            >
              Hủy
            </button>
            <button
              type="button"
              onClick={() => void handleConfirm()}
              disabled={pending}
              className={buttonPrimary}
            >
              {pending
                ? "Đang cập nhật…"
                : targetEnabled
                  ? "Xác nhận bật nhắc nhở gia hạn"
                  : "Xác nhận tắt nhắc nhở gia hạn"}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}