"use client";

import OrderInvoicePanel from "@/components/admin/OrderInvoicePanel";
import type { InvoiceOrderLike } from "@/components/admin/paymentOperations";
import OrderAfterSalesSection from "./OrderAfterSalesSection";
import OrderDetailHeader, {
  type OrderStatusUpdateInput,
} from "./OrderDetailHeader";
import OrderItemsPanel from "./OrderItemsPanel";
import OrderSidePanels from "./OrderSidePanels";

export default function OrderDetailView({
  order,
  allowedActions,
  isUpdating,
  variant = "page",
  onBack,
  onClose,
  onUpdateStatus,
  onCodCollect,
  onCodRemit,
  onRefused,
}: {
  order: Record<string, unknown>;
  allowedActions: string[];
  isUpdating: boolean;
  variant?: "page" | "dialog";
  onBack?: () => void;
  onClose?: () => void;
  onUpdateStatus: (updates: OrderStatusUpdateInput) => void;
  onCodCollect?: () => void;
  onCodRemit?: () => void;
  onRefused?: () => void;
}) {
  return (
    <div className="space-y-4 sm:space-y-5">
      <OrderDetailHeader
        order={order}
        allowedActions={allowedActions}
        isUpdating={isUpdating}
        variant={variant}
        onBack={onBack}
        onClose={onClose}
        onUpdateStatus={onUpdateStatus}
        onCodCollect={onCodCollect}
        onCodRemit={onCodRemit}
        onRefused={onRefused}
      />

      <div className="grid gap-4 sm:gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(280px,340px)] lg:items-start">
        <div className="min-w-0 space-y-4 sm:space-y-5">
          <OrderItemsPanel order={order} />
          <OrderAfterSalesSection order={order} disabled={isUpdating} />
        </div>
        <aside className="min-w-0 space-y-4 sm:space-y-5">
          <OrderSidePanels order={order} />
          <OrderInvoicePanel order={order as unknown as InvoiceOrderLike} />
        </aside>
      </div>
    </div>
  );
}
