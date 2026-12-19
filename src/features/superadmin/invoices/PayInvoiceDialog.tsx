"use client";

import { useState } from "react";
import api from "@/lib/api";
import { toast } from "sonner";
import { describeMutationError } from "@/lib/superadmin/api";
import { superadminEndpoint } from "@/lib/superadmin/contract";
import { newIdempotencyKey } from "@/lib/superadmin/idempotency";
import { ConfirmDialog, SA_MUTED } from "@/components/superadmin/ui";
import { cn } from "@/lib/utils";
import { formatAmount } from "./format";
import type { InvoiceRow } from "./types";

export default function PayInvoiceDialog({
  invoice,
  onClose,
  onDone,
}: {
  invoice: InvoiceRow;
  onClose: () => void;
  onDone: () => void;
}) {
  const [idempotencyKey] = useState(() => newIdempotencyKey("pay"));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const confirm = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await api.post(`${superadminEndpoint("invoices", invoice.id)}/pay`, {
        idempotency_key: idempotencyKey || undefined,
      });
      toast.success("Đã ghi nhận thanh toán sandbox.");
      onDone();
    } catch (caught: unknown) {
      const message = describeMutationError(caught, "Thanh toán sandbox thất bại.");
      setError(message);
      toast.error(message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <ConfirmDialog
      title="Thanh toán hóa đơn (sandbox)"
      description={`Hóa đơn ${invoice.invoice_number || `#${invoice.id}`} · ${formatAmount(invoice.amount)}`}
      confirmLabel="Thanh toán sandbox"
      busy={busy}
      error={error}
      onCancel={onClose}
      onConfirm={() => void confirm()}
    >
      <p className={cn("text-sm", SA_MUTED)}>
        Ghi nhận giao dịch mô phỏng (gateway sepay_sandbox), không phải tiền thật. Gửi lặp cùng idempotency key không tạo giao dịch/gia hạn hai lần; hóa đơn đã thanh toán không bị trừ lần nữa.
      </p>
    </ConfirmDialog>
  );
}
