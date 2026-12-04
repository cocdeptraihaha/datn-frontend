"use client";

import { ModalOverlay } from "@/components/ui/ModalOverlay";
import { MapPin, Phone, User, X } from "lucide-react";
import {
  FulfillmentStatusBadge,
  OrderStatusBadge,
  PaymentMethodChip,
  PaymentStatusBadge,
} from "@/components/admin/OrderStatusBadges";
import { formatMoney, parseVndAmount } from "@/lib/format";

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
    "px-3.5 py-2 rounded-lg text-xs font-semibold text-white shadow-sm transition-colors disabled:opacity-50 bg-emerald-600 hover:bg-emerald-700",
  neutral:
    "px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors disabled:opacity-50 bg-white border border-slate-300 text-slate-700 hover:bg-slate-100",
  danger:
    "px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors disabled:opacity-50 bg-rose-50 text-rose-600 border border-rose-200 hover:bg-rose-100",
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
        <span className="w-28 shrink-0 text-[11px] font-bold uppercase tracking-wider text-slate-400">
          {label}
        </span>
        {badge}
        {hint && <span className="text-xs text-slate-400">{hint}</span>}
      </div>
      {children ? <div className="flex flex-wrap gap-2">{children}</div> : null}
    </div>
  );
}

/**
 * Lazy-loaded from the orders list: the modal markup and its icons are only
 * downloaded the first time a merchant opens an order.
 *
 * Each action sends a single status axis, mirroring the backend contract:
 * cancelling is not a refund, and shipping progress is tracked separately.
 */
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
  onCodCollect?: (orderId: number, reference: string, amountDong: number) => void;
  onCodRemit?: (orderId: number, reference: string, amountDong: number) => void;
}) {
  const cancelled = order.status === "cancelled";
  const update = (updates: OrderStatusUpdate) => onUpdateStatus(order.id, updates);
  const allowed = order.allowed_actions ?? null;
  const can = (action: string) => (allowed ? allowed.includes(action) : true);

  // The default differs by event: collection defaults to the order total, but
  // remittance defaults to what was *actually collected* (they can differ).
  const codCollectedDong = Number(order.cod?.collected_dong ?? order.grand_total ?? 0);
  const codExpectedDong = Number(order.grand_total ?? 0);

  /**
   * Prompt for an evidence reference + amount. Returns null when the user
   * cancels either prompt, so cancelling never posts a monetary event.
   */
  const promptCod = (
    label: string,
    defaultAmountDong: number,
  ): { reference: string; amountDong: number } | null => {
    const reference = window.prompt(label);
    if (reference === null) return null;

    const amountRaw = window.prompt(
      `Số tiền (VND) — mặc định ${defaultAmountDong.toLocaleString("vi-VN")}:`,
      String(defaultAmountDong),
    );
    if (amountRaw === null) return null;

    const amountDong = parseVndAmount(amountRaw);
    if (amountDong === null) {
      window.alert("Số tiền không hợp lệ. Chỉ nhập số nguyên VND (ví dụ 360000 hoặc 360.000).");
      return null;
    }

    return { reference: reference.trim(), amountDong };
  };

  return (
    <ModalOverlay onClose={onClose} className="bg-slate-900/60 backdrop-blur-sm">
      <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 shadow-2xl border border-slate-100 relative animate-in fade-in zoom-in-95 duration-150 space-y-5">
        <button
          onClick={onClose}
          aria-label="Đóng"
          className="absolute right-4 top-4 p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100"
        >
          <X className="h-5 w-5" />
        </button>

        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h3 className="text-xl font-bold text-slate-900">
              Chi Tiết Đơn: {order.order_number}
            </h3>
            <OrderStatusBadge status={order.status} />
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Đặt lúc: {new Date(order.created_at).toLocaleString("vi-VN")}
          </p>
        </div>

        {/* Customer & Shipping Details */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs">
          <div className="space-y-1.5">
            <div className="font-bold uppercase text-slate-400 tracking-wider flex items-center gap-1.5 mb-1">
              <User className="h-3.5 w-3.5 text-emerald-600" /> Người Nhận Hàng
            </div>
            <div className="font-semibold text-slate-800 text-sm">{order.customer_name}</div>
            <div className="text-slate-600 flex items-center gap-1">
              <Phone className="h-3 w-3 text-slate-400" /> {order.customer_phone}
            </div>
            {order.customer_email && (
              <div className="text-slate-500">{order.customer_email}</div>
            )}
          </div>

          <div className="space-y-1.5">
            <div className="font-bold uppercase text-slate-400 tracking-wider flex items-center gap-1.5 mb-1">
              <MapPin className="h-3.5 w-3.5 text-rose-600" /> Địa Chỉ Giao Hàng
            </div>
            <div className="text-slate-700 leading-relaxed font-medium">
              {order.shipping_address?.address}
              {order.shipping_address?.ward && `, ${order.shipping_address.ward}`}
              {order.shipping_address?.district && `, ${order.shipping_address.district}`}
              {order.shipping_address?.city && `, ${order.shipping_address.city}`}
            </div>
            {order.notes && (
              <div className="pt-1 text-slate-500 italic">
                Ghi chú: &quot;{order.notes}&quot;
              </div>
            )}
          </div>
        </div>

        {/* Items Purchased */}
        <div>
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">
            Sản Phẩm Đã Mua ({order.items?.length ?? 0} dòng)
          </h4>
          <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
            {order.items?.map((item) => (
              <div key={item.id} className="p-3.5 flex items-center justify-between text-sm">
                <div>
                  <div className="font-bold text-slate-900">{item.product_name}</div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    SKU: <span className="font-mono">{item.sku}</span> • SL:{" "}
                    <strong className="text-slate-800">{item.quantity}</strong>
                  </div>
                </div>
                <div className="font-bold text-slate-900">{formatMoney(item.total)}</div>
              </div>
            ))}
          </div>

          <dl className="pt-3 space-y-1.5 text-sm">
            <div className="flex justify-between text-slate-500">
              <dt>Tạm tính</dt>
              <dd>{formatMoney(order.subtotal)}</dd>
            </div>
            {Number(order.discount_total ?? 0) > 0 && (
              <div className="flex justify-between text-slate-500">
                <dt>Giảm giá</dt>
                <dd>−{formatMoney(order.discount_total)}</dd>
              </div>
            )}
            <div className="flex justify-between text-slate-500">
              <dt>Phí vận chuyển</dt>
              <dd>{Number(order.shipping_total) > 0 ? formatMoney(order.shipping_total) : "Miễn phí"}</dd>
            </div>
            <div className="flex justify-between items-center pt-1.5 border-t border-slate-100">
              <dt className="font-semibold text-slate-600">Tổng thanh toán</dt>
              <dd className="text-xl font-black text-emerald-600">{formatMoney(order.grand_total)}</dd>
            </div>
          </dl>
        </div>

        {/* The three status axes stay independent on purpose. */}
        <div className="rounded-xl border border-slate-200 overflow-hidden">
          <div className="bg-slate-50 px-4 py-2.5 border-b border-slate-200">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600">
              Trạng thái &amp; Xử lý
            </h4>
          </div>
          <div className="divide-y divide-slate-100">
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
                  onClick={() => {
                    const result = promptCod(
                      "Mã/biên nhận shipper đã thu tiền (có thể để trống):",
                      codExpectedDong,
                    );
                    if (!result) return;
                    onCodCollect(order.id, result.reference, result.amountDong);
                  }}
                  className={actionClass.neutral}
                >
                  Đã thu tiền từ khách
                </button>
              )}
              {order.payment_method === "cod" && can("record_cod_remittance") && onCodRemit && (
                <button
                  disabled={isUpdating}
                  onClick={() => {
                    const result = promptCod(
                      "Mã chứng từ shop đã nhận tiền (có thể để trống):",
                      codCollectedDong,
                    );
                    if (!result) return;
                    onCodRemit(order.id, result.reference, result.amountDong);
                  }}
                  className={actionClass.primary}
                >
                  Shop đã nhận tiền
                </button>
              )}
              {order.payment_method !== "cod" && !order.uses_bank_hub && order.financial_status === "paid" && (
                <span className="text-[11px] text-slate-400">
                  Hoàn tiền cho đơn đã thanh toán thuộc quy trình P3 (chưa mở).
                </span>
              )}
            </StatusRow>

            {order.cod && (order.cod.collected_at || order.cod.remitted_at) ? (
              <div className="px-4 py-3 text-xs text-slate-600" data-testid="cod-evidence">
                <div className="font-semibold text-slate-700">Bằng chứng COD</div>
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
                  <p className="text-amber-700">Đang chờ shop xác nhận đã nhận tiền (remittance).</p>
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
            </StatusRow>
          </div>
        </div>
      </div>
    </ModalOverlay>
  );
}
