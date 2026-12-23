"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import CodEvidenceDialog from "@/components/admin/CodEvidenceDialog";
import type { CodEvidenceKind } from "@/lib/payment-form-schema";
import OrderDetailView from "@/features/admin/orders/OrderDetailView";
import useOrderDetail from "@/features/admin/orders/useOrderDetail";

export default function OrderDetailPage() {
  const router = useRouter();
  const [codDialog, setCodDialog] = useState<CodEvidenceKind | null>(null);
  const detail = useOrderDetail();
  const isBusy = detail.isUpdating;

  if (detail.loading)
    return (
      <div className="mx-auto flex max-w-7xl justify-center p-8">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-b-2 border-[var(--app-focus)]" />
          <p className="text-sm text-[var(--app-muted-foreground)]">
            Đang tải chi tiết đơn hàng…
          </p>
        </div>
      </div>
    );
  if (detail.error)
    return (
      <div className="mx-auto max-w-7xl p-4 sm:p-6 lg:p-8">
        <div
          role="alert"
          className="rounded-xl border border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] px-4 py-3 text-sm text-[var(--app-danger)]"
        >
          {detail.error}
        </div>
      </div>
    );
  if (!detail.order)
    return (
      <div className="mx-auto max-w-7xl p-4 sm:p-6 lg:p-8">
        <div className="rounded-xl border border-[var(--app-border)] bg-[var(--app-card)] px-4 py-8 text-center text-sm text-[var(--app-muted-foreground)]">
          Không tìm thấy đơn hàng.
        </div>
      </div>
    );

  return (
    <>
      <div className="mx-auto max-w-7xl space-y-4 p-4 sm:space-y-5 sm:p-6 lg:p-8">
        <OrderDetailView
          order={detail.typedOrder}
          allowedActions={detail.allowedActions}
          isUpdating={isBusy}
          variant="page"
          onBack={() => router.push("/admin/orders")}
          onUpdateStatus={detail.updateStatus}
          onCodCollect={() => setCodDialog("collection")}
          onCodRemit={() => setCodDialog("remittance")}
          onRefused={detail.handleRefused}
        />
      </div>
      {codDialog ? (
        <CodEvidenceDialog
          kind={codDialog}
          defaultAmountDong={detail.codDefaultAmount(codDialog)}
          onClose={() => setCodDialog(null)}
          onConfirm={(payload) => detail.recordCod(codDialog, payload)}
        />
      ) : null}
    </>
  );
}
