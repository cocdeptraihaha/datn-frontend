"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import CodEvidenceDialog from "@/components/admin/CodEvidenceDialog";
import type { CodEvidenceKind } from "@/lib/payment-form-schema";
import OrderDetailHeader from "@/features/admin/orders/OrderDetailHeader";
import OrderItemsPanel from "@/features/admin/orders/OrderItemsPanel";
import OrderReturnPanel from "@/features/admin/orders/OrderReturnPanel";
import OrderRequestPanel from "@/features/admin/orders/OrderRequestPanel";
import OrderSidePanels from "@/features/admin/orders/OrderSidePanels";
import useOrderDetail from "@/features/admin/orders/useOrderDetail";
import useOrderReturnEvidence, {
  type ReturnableItem,
} from "@/features/admin/orders/useOrderReturnEvidence";

export default function OrderDetailPage() {
  const router = useRouter();
  const [codDialog, setCodDialog] = useState<CodEvidenceKind | null>(null);
  const [returnPanelOpen, setReturnPanelOpen] = useState(false);
  const detail = useOrderDetail();
  const returnItems = Array.isArray(detail.typedOrder.items)
    ? (detail.typedOrder.items as ReturnableItem[])
    : [];
  const canReturnInventory = detail.allowedActions.includes(
    "return_to_inventory",
  );
  const returnState = useOrderReturnEvidence({
    items: returnItems,
    orderNumber: String(detail.typedOrder.order_number ?? ""),
    allowed: canReturnInventory,
  });
  const isBusy = detail.isUpdating || returnState.isSubmitting;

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
          isUpdating={isBusy}
          returnPanelOpen={returnPanelOpen}
          onBack={() => router.push("/admin/orders")}
          onUpdateStatus={detail.updateStatus}
          onOpenCod={setCodDialog}
          onRefused={detail.handleRefused}
          onToggleReturn={() => setReturnPanelOpen((open) => !open)}
        />
        {canReturnInventory && returnPanelOpen ? (
          <OrderReturnPanel
            items={returnItems}
            returnState={returnState}
            disabled={isBusy}
          />
        ) : null}

        <OrderRequestPanel
          orderId={Number(detail.typedOrder.id)}
          items={
            (detail.typedOrder.items as
              | Array<{
                  id: number | string;
                  product_name?: string;
                  variant_title?: string | null;
                  sku?: string | null;
                }>
              | undefined) ?? []
          }
          disabled={isBusy}
        />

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