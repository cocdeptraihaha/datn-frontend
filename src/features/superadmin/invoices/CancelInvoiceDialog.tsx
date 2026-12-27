"use client";

import { useRef, useState } from "react";
import api from "@/lib/api";
import { toast } from "sonner";
import { describeMutationError } from "@/lib/superadmin/api";
import { superadminEndpoint } from "@/lib/superadmin/contract";
import { ConfirmDialog, SA_MUTED } from "@/components/superadmin/ui";
import { cn } from "@/lib/utils";
import { formatAmount } from "./format";
import type { InvoiceRow } from "./types";

export default function CancelInvoiceDialog({
  invoice,
  onClose,
  onDone,
}: {
  invoice: InvoiceRow;
  onClose: () => void;
  onDone: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const [error, setError] = useState<string | null>(null);

  const confirm = async () => {
    if (busy || busyRef.current) return;
    if (invoice.status !== "pending" || !(Date.parse(invoice.expires_at ?? "") > Date.now())) {
      setError("Hóa đơn không còn trong hạn hủy.");
      return;
    }
    busyRef.current = true;
    setBusy(true);
    setError(null);
    try {
      await api.post(`${superadminEndpoint("invoices", invoice.id)}/cancel`);
      toast.success("Đã hủy hóa đơn.");
      onDone();
    } catch (caught: unknown) {
      const message = describeMutationError(caught, "Hủy hóa đơn thất bại.");
      setError(message);
      toast.error(message);
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  return (
    <ConfirmDialog
      title={`Hủy hóa đơn ${invoice.invoice_number || `#${invoice.id}`}`}
      description={`Hóa đơn ${invoice.invoice_number || `#${invoice.id}`} · ${formatAmount(invoice.amount)}`}
      confirmLabel="Hủy hóa đơn"
      cancelLabel="Đóng"
      tone="danger"
      busy={busy}
      error={error}
      onCancel={onClose}
      onConfirm={() => void confirm()}
    >
      <p className={cn("text-sm", SA_MUTED)}>
        Hóa đơn chuyển sang trạng thái Đã hủy và được giữ lại trong lịch sử. Gói cước hiện tại của cửa hàng không thay đổi.
      </p>
    </ConfirmDialog>
  );
}