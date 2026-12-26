"use client";

import { useState } from "react";
import { ModalOverlay } from "@/components/ui/ModalOverlay";
import CodEvidenceDialog, {
  type CodEvidenceConfirmPayload,
} from "@/components/admin/CodEvidenceDialog";
import OrderDetailView from "@/features/admin/orders/OrderDetailView";
import type { OrderInvoice, OrderRefundRow } from "@/components/admin/paymentOperations";
import type { OrderItemPreview } from "@/lib/order-display";
import type { CodEvidenceKind } from "@/lib/payment-form-schema";

export interface OrderItem {
  id: number;
  order_number: string;
  customer_name: string;
  customer_phone: string;
  customer_email?: string;
  status: string;
  financial_status: string;
  fulfillment_status: string;
  payment_method: string;
  uses_bank_hub?: boolean;
  grand_total: number;
  subtotal: number;
  discount_total?: number;
  shipping_total: number;
  created_at: string;
  shipping_address: {
    address: string;
    city?: string;
    district?: string;
    ward?: string;
    province?: string;
    country?: string;
    name?: string;
    phone?: string;
  };
  notes?: string;
  /** Merchant-admin-only money evidence (absent on public responses). */
  cod?: {
    collected_at: string | null;
    collected_dong: number | null;
    collection_reference: string | null;
    remitted_at: string | null;
    remitted_dong: number | null;
    remittance_reference: string | null;
    pending_remittance: boolean;
  } | null;
  allowed_actions?: string[] | null;
  invoice?: OrderInvoice | null;
  invoices?: OrderInvoice[] | null;
  refunds?: OrderRefundRow[] | null;
  refund_links?: Array<{ id: number; status: string }>;
  item_preview?: OrderItemPreview | null;
  other_items_count?: number;
  returns?: Array<{
    id: number;
    reason?: string;
    status?: string;
    images?: Array<{ id: number; url: string }>;
  }>;
  items?: Array<{
    id: number;
    product_name: string;
    image_url?: string | null;
    variant_title?: string;
    sku?: string;
    price: number;
    unit_price?: number;
    quantity: number;
    total: number;
    options_snapshot?: Record<string, string>;
  }>;
}

export interface OrderStatusUpdate {
  status?: string;
  financial_status?: string;
  fulfillment_status?: string;
}

export default function OrderDetailDialog({
  order,
  isUpdating,
  onClose,
  onUpdateStatus,
  onCodCollect,
  onCodRemit,
}: {
  order: OrderItem;
  isUpdating: boolean;
  onClose: () => void;
  onUpdateStatus: (orderId: number, updates: OrderStatusUpdate) => void;
  onCodCollect?: (
    orderId: number,
    reference: string | null,
    amountDong: number,
  ) => void | Promise<void>;
  onCodRemit?: (
    orderId: number,
    reference: string | null,
    amountDong: number,
  ) => void | Promise<void>;
}) {
  const [codDialog, setCodDialog] = useState<CodEvidenceKind | null>(null);
  const allowedActions = Array.isArray(order.allowed_actions)
    ? order.allowed_actions
    : [];
  const codCollectedDong = Number(order.cod?.collected_dong ?? order.grand_total ?? 0);
  const codExpectedDong = Number(order.grand_total ?? 0);

  const handleCodConfirm = async (payload: CodEvidenceConfirmPayload) => {
    if (codDialog === "collection") {
      await onCodCollect?.(order.id, payload.reference, payload.amountDong);
    } else if (codDialog === "remittance") {
      await onCodRemit?.(order.id, payload.reference, payload.amountDong);
    }
  };

  return (
    <>
      <ModalOverlay
        onClose={onClose}
        className="z-50 bg-[var(--app-overlay)] backdrop-blur-sm"
      >
        <div className="relative max-h-[92vh] w-full max-w-5xl overflow-y-auto rounded-2xl border border-[var(--app-border)] bg-[var(--app-popover)] p-4 text-[var(--app-popover-foreground)] shadow-2xl animate-in fade-in zoom-in-95 duration-150 sm:p-6">
          <OrderDetailView
            order={order as unknown as Record<string, unknown>}
            allowedActions={allowedActions}
            isUpdating={isUpdating}
            variant="dialog"
            onClose={onClose}
            onUpdateStatus={(updates) => onUpdateStatus(order.id, updates)}
            onCodCollect={
              onCodCollect ? () => setCodDialog("collection") : undefined
            }
            onCodRemit={
              onCodRemit ? () => setCodDialog("remittance") : undefined
            }
          />
        </div>
      </ModalOverlay>
      {codDialog ? (
        <CodEvidenceDialog
          kind={codDialog}
          defaultAmountDong={
            codDialog === "remittance" ? codCollectedDong : codExpectedDong
          }
          onClose={() => setCodDialog(null)}
          onConfirm={handleCodConfirm}
        />
      ) : null}
    </>
  );
}
