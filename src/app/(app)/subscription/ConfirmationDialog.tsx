"use client";

import { Loader2, X } from "lucide-react";
import { formatMoney } from "@/features/subscription/subscriptionTypes";

type ConfirmationDialogProps = {
  planName: string;
  price: number;
  trialDays: number;
  submitting: boolean;
  onCancel: () => void;
  onConfirm: () => void;
};

export default function ConfirmationDialog({
  planName,
  price,
  trialDays,
  submitting,
  onCancel,
  onConfirm,
}: ConfirmationDialogProps) {
  const busy = submitting;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-ml-ink/40 backdrop-blur-[2px]"
        onClick={busy ? undefined : onCancel}
        aria-hidden="true"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-subscription-title"
        className="relative w-full max-w-md rounded-2xl border border-ml-hairline bg-ml-canvas p-6 shadow-[0_24px_60px_rgba(15,15,14,0.24)]"
      >
        <button
          type="button"
          onClick={onCancel}
          disabled={busy}
          aria-label="Đóng"
          className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-full text-ml-steel transition-colors hover:bg-ml-surface hover:text-ml-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ml-mint disabled:cursor-not-allowed"
        >
          <X className="h-4 w-4" />
        </button>

        <h2 id="confirm-subscription-title" className="pr-8 text-lg font-semibold">
          Bắt đầu dùng thử {trialDays} ngày
        </h2>
        <p className="mt-1 text-sm leading-[1.5] text-ml-slate">
          Bạn sẽ dùng đầy đủ tính năng miễn phí. Hết {trialDays} ngày, gói dùng thử
          kết thúc và bạn có thể mua gói trả phí qua hoá đơn trong trang quản trị.
        </p>

        <dl className="mt-5 space-y-3 rounded-xl bg-ml-surface px-4 py-4 text-sm">
          <div className="flex items-center justify-between gap-4">
            <dt className="text-ml-slate">Gói</dt>
            <dd className="font-medium">{planName}</dd>
          </div>
          <div className="flex items-center justify-between gap-4">
            <dt className="text-ml-slate">Hôm nay</dt>
            <dd className="font-medium">{formatMoney(0)}</dd>
          </div>
          <div className="flex items-center justify-between gap-4">
            <dt className="text-ml-slate">Giá gói trả phí</dt>
            <dd className="font-medium">{formatMoney(price)} / tháng</dd>
          </div>
        </dl>

        <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="h-11 rounded-full border border-ml-hairline px-5 text-sm font-medium text-ml-ink transition-colors hover:bg-ml-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ml-mint focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:text-ml-muted"
          >
            Huỷ
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            autoFocus
            className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-ml-ink px-5 text-sm font-medium text-white transition-colors hover:bg-ml-charcoal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ml-mint focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-ml-hairline disabled:text-ml-muted"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            Bắt đầu dùng thử
          </button>
        </div>
      </div>
    </div>
  );
}
