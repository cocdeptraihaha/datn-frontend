"use client";

import { useState } from "react";
import api from "@/lib/api";
import { toast } from "sonner";
import { describeMutationError } from "@/lib/superadmin/api";
import { superadminEndpoint } from "@/lib/superadmin/contract";
import { ConfirmDialog } from "@/components/superadmin/ui";
import type { CouponItem } from "./types";

export default function CouponDeleteDialog({
  coupon,
  onClose,
  onDone,
}: {
  coupon: CouponItem;
  onClose: () => void;
  onDone: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const confirm = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await api.delete(superadminEndpoint("coupons", coupon.id));
      toast.success("Đã xóa mã giảm giá.");
      onDone();
    } catch (caught: unknown) {
      const message = describeMutationError(caught, "Không thể xóa mã giảm giá.");
      setError(message);
      toast.error(message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <ConfirmDialog
      title={`Xóa mã ${coupon.code || coupon.id}`}
      description="Mã đã được sử dụng có thể bị backend chặn xóa; hãy tắt mã thay vì xóa."
      confirmLabel="Xóa mã"
      tone="danger"
      busy={busy}
      error={error}
      onCancel={onClose}
      onConfirm={() => void confirm()}
    />
  );
}
