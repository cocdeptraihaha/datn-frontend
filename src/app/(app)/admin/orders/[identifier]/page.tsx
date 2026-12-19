"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";
import CodEvidenceDialog from "@/components/admin/CodEvidenceDialog";
import type { CodEvidenceKind } from "@/lib/payment-form-schema";
import OrderDetailHeader from "@/features/admin/orders/OrderDetailHeader";
import OrderItemsPanel from "@/features/admin/orders/OrderItemsPanel";
import OrderSidePanels from "@/features/admin/orders/OrderSidePanels";
import useOrderDetail from "@/features/admin/orders/useOrderDetail";
import useOrderReturnEvidence from "@/features/admin/orders/useOrderReturnEvidence";

export default function OrderDetailPage() {
  const router = useRouter();
  const [codDialog, setCodDialog] = useState<CodEvidenceKind | null>(null);
  const detail = useOrderDetail();
  const rma = useOrderReturnEvidence();

  if (detail.loading)
    return (
      <div className="p-8 flex justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[var(--app-focus)]"></div>
      </div>
    );
  if (detail.error)
    return <div className="p-8 text-[var(--app-danger)]">{detail.error}</div>;
  if (!detail.order) return <div className="p-8">Order not found</div>;

  return (
    <>
      <div className="max-w-7xl mx-auto p-4 sm:p-6 lg:p-8 space-y-6">
        <OrderDetailHeader
          typedOrder={detail.typedOrder}
          identifier={detail.identifier}
          allowedActions={detail.allowedActions}
          rmaFileCount={rma.rmaFiles.length}
          rmaInputRef={rma.rmaInputRef}
          onBack={() => router.push("/admin/orders")}
          onUpdateStatus={detail.updateStatus}
          onOpenCod={setCodDialog}
          onRefused={detail.handleRefused}
          onRmaFiles={rma.handleRmaFiles}
          onRMA={() =>
            rma.handleRMA(
              String(detail.typedOrder.order_number ?? ""),
            )
          }
        />

        {rma.rmaFiles.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            {rma.rmaFiles.map((image, index) => (
              <div
                key={image.preview}
                className="relative h-16 w-16 overflow-hidden rounded-lg border border-[var(--app-border)] bg-[var(--app-muted)]"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={image.preview}
                  alt={`Ảnh minh chứng ${index + 1}`}
                  className="h-full w-full object-cover"
                />
                <button
                  type="button"
                  onClick={() => rma.removeRmaFile(index)}
                  className="absolute top-0.5 right-0.5 rounded bg-[var(--app-card)] p-0.5 text-[var(--app-muted-foreground)] hover:text-[var(--app-danger)]"
                  title="Bỏ ảnh"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            ))}
          </div>
        ) : null}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            <OrderItemsPanel typedOrder={detail.typedOrder} />
          </div>
          <div className="space-y-6">
            <OrderSidePanels typedOrder={detail.typedOrder} />
          </div>
        </div>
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
