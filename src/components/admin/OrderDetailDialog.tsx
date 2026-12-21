"use client";

import { useState } from "react";
import Link from "next/link";
import { ModalOverlay } from "@/components/ui/ModalOverlay";
import { MapPin, Phone, User, X } from "lucide-react";
import {
  FulfillmentStatusBadge,
  OrderStatusBadge,
  PaymentMethodChip,
  PaymentStatusBadge,
} from "@/components/admin/OrderStatusBadges";
import CodEvidenceDialog, { type CodEvidenceConfirmPayload } from "@/components/admin/CodEvidenceDialog";
import OrderInvoicePanel from "@/components/admin/OrderInvoicePanel";
import OrderRefundPanel from "@/components/admin/OrderRefundPanel";
import OrderRequestPanel from "@/features/admin/orders/OrderRequestPanel";
import { formatMoney } from "@/lib/format";
import type { CodEvidenceKind } from "@/lib/payment-form-schema";
import type { OrderInvoice, OrderRefundRow } from "@/components/admin/paymentOperations";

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
  returns?: Array<{ id: number; reason?: string; status?: string }>;
  items?: Array<{
    id: number;
    product_name: string;
    variant_title?: string;
    sku?: string;
    price: number;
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

const actionClass = {
  primary:
    "px-3.5 py-2 rounded-lg text-xs font-semibold text-[var(--app-primary-foreground)] shadow-sm transition-colors disabled:opacity-50 bg-[var(--app-primary)] hover:bg-[var(--app-primary-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]",
  neutral:
    "px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors disabled:opacity-50 bg-[var(--app-card)] border border-[var(--app-border)] text-[var(--app-card-foreground)] hover:bg-[var(--app-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]",
  danger:
    "px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors disabled:opacity-50 bg-[var(--app-danger-bg)] text-[var(--app-danger)] border border-[var(--app-danger-border)] hover:border-[var(--app-danger)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]",
};

function StatusRow({
  label,
  hint,
  badge,
  children,
}: {
  label: string;
  hint?: React.ReactNode;
  badge: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-center gap-3">
        <span className="w-28 shrink-0 text-[11px] font-bold uppercase tracking-wider text-[var(--app-muted-foreground)]">
          {label}
        </span>
        {badge}
        {hint && <span className="text-xs text-[var(--app-muted-foreground)]">{hint}</span>}
      </div>
      {children ? <div className="flex flex-wrap gap-2">{children}</div> : null}
    </div>
  );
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
  onCodCollect?: (orderId: number, reference: string | null, amountDong: number) => void | Promise<void>;
  onCodRemit?: (orderId: number, reference: string | null, amountDong: number) => void | Promise<void>;
}) {
  const cancelled = order.status === "cancelled";
  const update = (updates: OrderStatusUpdate) => onUpdateStatus(order.id, updates);
  const can = (action: string) =>
    Array.isArray(order.allowed_actions) &&
    order.allowed_actions.includes(action);

  const codCollectedDong = Number(order.cod?.collected_dong ?? order.grand_total ?? 0);
  const codExpectedDong = Number(order.grand_total ?? 0);

  const [codDialog, setCodDialog] = useState<CodEvidenceKind | null>(null);

  const handleCodConfirm = async (payload: CodEvidenceConfirmPayload) => {
    if (codDialog === "collection") {
      await onCodCollect?.(order.id, payload.reference, payload.amountDong);
    } else if (codDialog === "remittance") {
      await onCodRemit?.(order.id, payload.reference, payload.amountDong);
    }
  };

  return (
    <>
    <ModalOverlay onClose={onClose} className="bg-[var(--app-overlay)] backdrop-blur-sm">
      <div className="bg-[var(--app-popover)] text-[var(--app-popover-foreground)] rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 shadow-2xl border border-[var(--app-border)] relative animate-in fade-in zoom-in-95 duration-150 space-y-5">
        <button
          onClick={onClose}
          aria-label="Đóng"
          className="absolute right-4 top-4 p-1.5 text-[var(--app-muted-foreground)] hover:text-[var(--app-popover-foreground)] rounded-lg hover:bg-[var(--app-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]"
        >
          <X className="h-5 w-5" />
        </button>

        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h3 className="text-xl font-bold text-[var(--app-popover-foreground)]">
              Chi Tiết Đơn: {order.order_number}
            </h3>
            <OrderStatusBadge status={order.status} />
          </div>
          <p className="text-xs text-[var(--app-muted-foreground)] mt-1">
            Đặt lúc: {new Date(order.created_at).toLocaleString("vi-VN")}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-xl bg-[var(--app-muted)] border border-[var(--app-border)] text-xs">
          <div className="space-y-1.5">
            <div className="font-bold uppercase text-[var(--app-muted-foreground)] tracking-wider flex items-center gap-1.5 mb-1">
              <User className="h-3.5 w-3.5 text-[var(--app-primary)]" /> Người Nhận Hàng
            </div>
            <div className="font-semibold text-[var(--app-popover-foreground)] text-sm">{order.customer_name}</div>
            <div className="text-[var(--app-muted-foreground)] flex items-center gap-1">
              <Phone className="h-3 w-3 text-[var(--app-muted-foreground)]" /> {order.customer_phone}
            </div>
            {order.customer_email && (
              <div className="text-[var(--app-muted-foreground)]">{order.customer_email}</div>
            )}
          </div>

          <div className="space-y-1.5">
            <div className="font-bold uppercase text-[var(--app-muted-foreground)] tracking-wider flex items-center gap-1.5 mb-1">
              <MapPin className="h-3.5 w-3.5 text-[var(--app-danger)]" /> Địa Chỉ Giao Hàng
            </div>
            <div className="text-[var(--app-popover-foreground)] leading-relaxed font-medium">
              {order.shipping_address?.address}
              {order.shipping_address?.ward && `, ${order.shipping_address.ward}`}
              {order.shipping_address?.district && `, ${order.shipping_address.district}`}
              {order.shipping_address?.city && `, ${order.shipping_address.city}`}
            </div>
            {order.notes && (
              <div className="pt-1 text-[var(--app-muted-foreground)] italic">
                Ghi chú: &quot;{order.notes}&quot;
              </div>
            )}
          </div>
        </div>

        <div>
          <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--app-muted-foreground)] mb-3">
            Sản Phẩm Đã Mua ({order.items?.length ?? 0} dòng)
          </h4>
          <div className="divide-y divide-[var(--app-border)] border border-[var(--app-border)] rounded-xl overflow-hidden">
            {order.items?.map((item) => (
              <div key={item.id} className="p-3.5 flex items-center justify-between text-sm">
                <div>
                  <div className="font-bold text-[var(--app-popover-foreground)]">{item.product_name}</div>
                  <div className="text-xs text-[var(--app-muted-foreground)] mt-0.5">
                    SKU: <span className="font-mono">{item.sku}</span> • SL:{" "}
                    <strong className="text-[var(--app-popover-foreground)]">{item.quantity}</strong>
                  </div>
                </div>
                <div className="font-bold text-[var(--app-popover-foreground)]">{formatMoney(item.total)}</div>
              </div>
            ))}
          </div>

          <dl className="pt-3 space-y-1.5 text-sm">
            <div className="flex justify-between text-[var(--app-muted-foreground)]">
              <dt>Tạm tính</dt>
              <dd>{formatMoney(order.subtotal)}</dd>
            </div>
            {Number(order.discount_total ?? 0) > 0 && (
              <div className="flex justify-between text-[var(--app-muted-foreground)]">
                <dt>Giảm giá</dt>
                <dd>−{formatMoney(order.discount_total)}</dd>
              </div>
            )}
            <div className="flex justify-between text-[var(--app-muted-foreground)]">
              <dt>Phí vận chuyển</dt>
              <dd>{Number(order.shipping_total) > 0 ? formatMoney(order.shipping_total) : "Miễn phí"}</dd>
            </div>
            <div className="flex justify-between items-center pt-1.5 border-t border-[var(--app-border)]">
              <dt className="font-semibold text-[var(--app-popover-foreground)]">Tổng thanh toán</dt>
              <dd className="text-xl font-black text-[var(--app-primary)]">{formatMoney(order.grand_total)}</dd>
            </div>
          </dl>
        </div>

        <div className="rounded-xl border border-[var(--app-border)] overflow-hidden">
          <div className="bg-[var(--app-muted)] px-4 py-2.5 border-b border-[var(--app-border)] flex items-center justify-between gap-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--app-popover-foreground)]">
              Trạng thái &amp; Xử lý
            </h4>
            {isUpdating ? (
              <span
                role="status"
                className="text-[11px] font-semibold text-[var(--app-muted-foreground)]"
              >
                Đang lưu...
              </span>
            ) : null}
          </div>
          <div className="divide-y divide-[var(--app-border)]">
            <StatusRow
              label="Đơn hàng"
              badge={<OrderStatusBadge status={order.status} />}
            >
              {order.status === "open" && can("confirm") && (
                <button
                  disabled={isUpdating}
                  onClick={() => update({ status: "confirmed" })}
                  className={actionClass.primary}
                >
                  Xác nhận đơn
                </button>
              )}
              {order.status === "confirmed" && can("complete") && (
                <button
                  disabled={isUpdating}
                  onClick={() => update({ status: "completed" })}
                  className={actionClass.primary}
                >
                  Hoàn thành đơn
                </button>
              )}
              {!cancelled && order.status !== "completed" && can("cancel") && (
                <button
                  disabled={isUpdating}
                  onClick={() => {
                    if (window.confirm("Hủy đơn hàng này và tự động hoàn trả tồn kho?")) {
                      update({ status: "cancelled" });
                    }
                  }}
                  className={actionClass.danger}
                >
                  Hủy đơn (hoàn tồn kho)
                </button>
              )}
            </StatusRow>

            <StatusRow
              label="Thanh toán"
              badge={<PaymentStatusBadge status={order.financial_status} />}
              hint={<PaymentMethodChip method={order.payment_method} />}
            >
              {/* COD money is evidence-backed, never a free "mark paid" click.
                  Collection (customer -> courier) and remittance (courier ->
                  shop, which marks paid) are separate, audited events. */}
              {order.payment_method === "cod" && !cancelled && can("record_cod_collection") && onCodCollect && (
                <button
                  disabled={isUpdating}
                  onClick={() => setCodDialog("collection")}
                  className={actionClass.neutral}
                >
                  Đã thu tiền từ khách
                </button>
              )}
              {order.payment_method === "cod" && can("record_cod_remittance") && onCodRemit && (
                <button
                  disabled={isUpdating}
                  onClick={() => setCodDialog("remittance")}
                  className={actionClass.primary}
                >
                  Shop đã nhận tiền
                </button>
              )}
            </StatusRow>

            {order.cod && (order.cod.collected_at || order.cod.remitted_at) ? (
              <div className="px-4 py-3 text-xs text-[var(--app-muted-foreground)]" data-testid="cod-evidence">
                <div className="font-semibold text-[var(--app-popover-foreground)]">Bằng chứng COD</div>
                {order.cod.collected_at && (
                  <p>
                    Khách đã trả: {formatMoney(order.cod.collected_dong ?? 0)} · {new Date(order.cod.collected_at).toLocaleString("vi-VN")}
                    {order.cod.collection_reference ? ` · ${order.cod.collection_reference}` : ""}
                  </p>
                )}
                {order.cod.remitted_at ? (
                  <p>
                    Shop đã nhận: {formatMoney(order.cod.remitted_dong ?? 0)} · {new Date(order.cod.remitted_at).toLocaleString("vi-VN")}
                    {order.cod.remittance_reference ? ` · ${order.cod.remittance_reference}` : ""}
                  </p>
                ) : (
                  <p className="text-[var(--app-warning)]">Đang chờ shop xác nhận đã nhận tiền (remittance).</p>
                )}
              </div>
            ) : null}

            <StatusRow
              label="Giao hàng"
              badge={<FulfillmentStatusBadge status={order.fulfillment_status} />}
            >
              {!cancelled && order.fulfillment_status === "unfulfilled" && can("dispatch") && (
                <button
                  disabled={isUpdating}
                  onClick={() => update({ fulfillment_status: "fulfilled" })}
                  className={actionClass.neutral}
                >
                  Bắt đầu giao hàng
                </button>
              )}
              {!cancelled && order.fulfillment_status === "fulfilled" && can("mark_delivered") && (
                <button
                  disabled={isUpdating}
                  onClick={() => update({ fulfillment_status: "delivered" })}
                  className={actionClass.primary}
                >
                  Xác nhận đã giao
                </button>
              )}
              {can("return_to_inventory") && !isUpdating && (
                <Link
                  href={`/admin/orders/${order.id}`}
                  className={actionClass.neutral}
                >
                  Trả hàng về kho
                </Link>
              )}
            </StatusRow>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4">
          <OrderInvoicePanel order={order} />
          <OrderRefundPanel order={order} />
          <OrderRequestPanel orderId={order.id} items={order.items} disabled={isUpdating} />
        </div>
      </div>
    </ModalOverlay>
    {codDialog ? (
      <CodEvidenceDialog
        kind={codDialog}
        defaultAmountDong={codDialog === "remittance" ? codCollectedDong : codExpectedDong}
        onClose={() => setCodDialog(null)}
        onConfirm={handleCodConfirm}
      />
    ) : null}
    </>
  );
}
