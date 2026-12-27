"use client";

import {
  Ban,
  Check,
  CreditCard,
  Loader2,
  MapPin,
  Package,
  RefreshCw,
  Truck,
  Undo2,
} from "lucide-react";
import {
  useCustomerOrderActionsQuery,
  useCustomerOrderDetailQuery,
} from "@/features/customer-orders/queries";
import type {
  CustomerHistoryOrder,
  CustomerHistoryOrderItem,
} from "@/features/customer-orders/queries";
import {
  FINANCIAL_STATUS,
  FULFILLMENT_STATUS,
  ORDER_STATUS,
  PAYMENT_METHOD_LABELS,
  statusMeta,
  type StatusMeta,
  type StatusTone,
} from "@/lib/orderStatus";
import { formatDateTime, formatMoney } from "@/lib/format";
import OrderProductThumbnail from "@/components/OrderProductThumbnail";
import { orderVariantLabel } from "@/lib/order-display";
import AccountOrderActions, {
  AccountOrderRequestTracking,
} from "./AccountOrderActions";
import AccountOrderBuyAgain from "./AccountOrderBuyAgain";
import AccountOrderAfterSales from "../after-sales/AccountOrderAfterSales";
import CancellationRefundPanel from "./CancellationRefundPanel";

const SHIPMENT_STEPS = ["unfulfilled", "fulfilled", "delivered"];

const FALLBACK_STATUS: StatusMeta = {
  label: "Chưa có thông tin",
  tone: "slate",
};

const STATUS_TONE_CLASS: Record<StatusTone, string> = {
  blue: "border-blue-200 bg-blue-50 text-blue-700",
  amber: "border-amber-200 bg-amber-50 text-amber-800",
  emerald: "border-emerald-200 bg-emerald-50 text-emerald-700",
  rose: "border-rose-200 bg-rose-50 text-rose-700",
  violet: "border-violet-200 bg-violet-50 text-violet-700",
  slate: "border-tenant-foreground/10 bg-tenant-background text-tenant-foreground/80",
};

function StatusBadge({ meta }: { meta: StatusMeta }) {
  return (
    <span
      className={`inline-flex max-w-full items-center rounded-full border px-2 py-0.5 text-xs font-medium leading-5 ${STATUS_TONE_CLASS[meta.tone]}`}
    >
      {meta.label}
    </span>
  );
}

function OrderStatusSummary({ order }: { order: CustomerHistoryOrder }) {
  const rows: Array<{ label: string; meta: StatusMeta }> = [
    {
      label: "Đơn hàng",
      meta: order.status
        ? statusMeta(ORDER_STATUS, order.status)
        : FALLBACK_STATUS,
    },
    {
      label: "Giao hàng",
      meta: order.fulfillment_status
        ? statusMeta(FULFILLMENT_STATUS, order.fulfillment_status)
        : FALLBACK_STATUS,
    },
    {
      label: "Thanh toán",
      meta: order.financial_status
        ? statusMeta(FINANCIAL_STATUS, order.financial_status)
        : FALLBACK_STATUS,
    },
  ];
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        {rows.map((row) => (
          <div key={row.label} className="flex min-w-0 items-center gap-1.5">
            <span className="whitespace-nowrap text-xs text-tenant-foreground/70">
              {row.label}
            </span>
            <StatusBadge meta={row.meta} />
          </div>
        ))}
      </div>
      <p className="text-xs text-tenant-foreground/70">
        Đặt lúc{" "}
        <span className="font-medium text-tenant-foreground/80">
          {formatDateTime(order.created_at)}
        </span>
      </p>
    </div>
  );
}

function ShipmentProgress({ order }: { order: CustomerHistoryOrder }) {
  if (order.status === "cancelled") {
    return (
      <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
        <Ban aria-hidden="true" className="h-4 w-4 shrink-0" />
        Đơn hàng đã hủy
      </div>
    );
  }
  if (order.fulfillment_status === "returned") {
    return (
      <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-800">
        <Undo2 aria-hidden="true" className="h-4 w-4 shrink-0" />
        Đơn hàng đã trả hàng
      </div>
    );
  }
  const currentIndex =
    order.fulfillment_status === "delivered"
      ? 2
      : order.fulfillment_status === "fulfilled"
        ? 1
        : 0;
  return (
    <section className="rounded-xl border border-tenant-foreground/10 bg-tenant-background p-3 sm:p-4">
      <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-tenant-foreground/70">
        <Truck aria-hidden="true" className="h-4 w-4 text-tenant-primary" />
        Tiến trình giao hàng
      </h3>
      <ol className="mt-3 grid grid-cols-3">
        {SHIPMENT_STEPS.map((step, index) => {
          const meta = statusMeta(FULFILLMENT_STATUS, step);
          const reached = index <= currentIndex;
          const current = index === currentIndex;
          return (
            <li
              key={step}
              aria-current={current ? "step" : undefined}
              className="relative flex min-w-0 flex-col items-center gap-2 text-center"
            >
              {index > 0 ? (
                <span
                  aria-hidden="true"
                  className={`absolute -left-1/2 top-4 h-0.5 w-full -translate-y-1/2 ${
                    reached ? "bg-tenant-primary" : "bg-tenant-foreground/15"
                  }`}
                />
              ) : null}
              <span
                className={`relative z-10 flex h-8 w-8 items-center justify-center rounded-full border-2 ${
                  current
                    ? "border-tenant-primary bg-tenant-primary text-tenant-primary-foreground ring-4 ring-tenant-primary/20"
                    : reached
                      ? "border-tenant-primary bg-tenant-primary text-tenant-primary-foreground"
                      : "border-tenant-foreground/15 bg-tenant-surface text-tenant-foreground/50"
                }`}
              >
                {reached ? (
                  <Check
                    aria-hidden="true"
                    className="h-4 w-4"
                    strokeWidth={2.5}
                  />
                ) : (
                  <span className="h-1.5 w-1.5 rounded-full bg-current" />
                )}
              </span>
              <span
                className={`text-xs leading-snug ${
                  current
                    ? "font-semibold text-tenant-foreground"
                    : reached
                      ? "font-medium text-tenant-foreground/80"
                      : "text-tenant-foreground/70"
                }`}
              >
                {meta.label}
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function InlineError({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) {
  return (
    <div
      role="alert"
      className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
    >
      <p>{message}</p>
      <button
        type="button"
        onClick={onRetry}
        className="mt-2 inline-flex min-h-11 items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm font-medium text-red-700 transition hover:bg-red-100 focus:outline-none focus:ring-2 focus:ring-tenant-primary"
      >
        <RefreshCw aria-hidden="true" className="h-4 w-4" />
        Thử lại
      </button>
    </div>
  );
}

function ShippingPaymentSection({ order }: { order: CustomerHistoryOrder }) {
  const address = order.shipping_address;
  const parts = [address?.address, address?.ward, address?.district, address?.city]
    .filter((part) => typeof part === "string" && part.trim() !== "")
    .join(", ");
  const name = address?.name || order.customer_name;
  const phone = address?.phone || order.customer_phone;
  const method = order.payment_method
    ? PAYMENT_METHOD_LABELS[order.payment_method] ?? order.payment_method
    : "Chưa có thông tin";
  return (
    <section className="space-y-3 rounded-xl border border-tenant-foreground/10 bg-tenant-background p-3 text-sm sm:p-4">
      <h3 className="flex items-center gap-2 text-sm font-semibold text-tenant-foreground">
        <Truck aria-hidden="true" className="h-4 w-4 text-tenant-primary" />
        Giao hàng &amp; thanh toán
      </h3>
      <div className="space-y-1.5">
        <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-tenant-foreground/70">
          <MapPin aria-hidden="true" className="h-3.5 w-3.5 text-tenant-primary" />
          Địa chỉ giao hàng
        </p>
        {name ? (
          <p className="font-medium text-tenant-foreground">{name}</p>
        ) : null}
        {phone ? <p className="text-tenant-foreground/80">{phone}</p> : null}
        <p className="break-words text-tenant-foreground/80">
          {parts || "Chưa có địa chỉ giao hàng"}
        </p>
      </div>
      <div className="flex items-start gap-2 border-t border-tenant-foreground/10 pt-3">
        <CreditCard
          aria-hidden="true"
          className="mt-0.5 h-4 w-4 shrink-0 text-tenant-primary"
        />
        <p className="min-w-0 text-sm text-tenant-foreground/80">
          Phương thức thanh toán:{" "}
          <span className="font-semibold text-tenant-foreground">{method}</span>
        </p>
      </div>
    </section>
  );
}

function OrderLines({ items }: { items: CustomerHistoryOrderItem[] }) {
  if (items.length === 0) {
    return (
      <p className="text-sm text-tenant-foreground/70">
        Đơn hàng chưa có chi tiết sản phẩm.
      </p>
    );
  }
  return (
    <ul className="divide-y divide-tenant-foreground/10">
      {items.map((item) => {
        const variant = orderVariantLabel(item);
        const hasPrice = item.price !== undefined && item.price !== null;
        return (
          <li
            key={String(item.id)}
            className="flex items-start justify-between gap-3 py-3 text-sm first:pt-0 last:pb-0"
          >
            <div className="flex min-w-0 items-start gap-2">
              <OrderProductThumbnail imageUrl={item.image_url} name={item.product_name} storefront className="h-12 w-12" />
              <div className="min-w-0 space-y-1">
              <p className="break-words font-medium leading-snug text-tenant-foreground">
                {item.product_name}
              </p>
              {variant ? (
                <p className="break-words text-xs text-tenant-foreground/70">
                  {variant}
                </p>
              ) : null}
              <p className="text-xs tabular-nums text-tenant-foreground/70">
                {hasPrice
                  ? `${item.quantity} × ${formatMoney(item.price)}`
                  : `SL: ${item.quantity}`}
              </p>
              </div>
            </div>
            <span className="shrink-0 text-sm font-semibold tabular-nums text-tenant-foreground">
              {item.total !== undefined && item.total !== null
                ? formatMoney(item.total)
                : "—"}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

function OrderTotals({ order }: { order: CustomerHistoryOrder }) {
  const hasBreakdown =
    order.subtotal != null ||
    order.shipping_total != null ||
    order.discount_total != null;
  const discount = Number(order.discount_total ?? 0);
  return (
    <section className="rounded-xl border border-tenant-foreground/10 bg-tenant-background p-3 text-sm sm:p-4">
      <h3 className="text-sm font-semibold text-tenant-foreground">
        Chi tiết thanh toán
      </h3>
      <dl className="mt-3 space-y-2">
        {hasBreakdown ? (
          <>
            <div className="flex items-center justify-between gap-3 text-tenant-foreground/80">
              <dt>Tạm tính</dt>
              <dd className="tabular-nums">{formatMoney(order.subtotal ?? 0)}</dd>
            </div>
            {discount > 0 ? (
              <div className="flex items-center justify-between gap-3 text-tenant-foreground/80">
                <dt>Giảm giá</dt>
                <dd className="tabular-nums">−{formatMoney(discount)}</dd>
              </div>
            ) : null}
            <div className="flex items-center justify-between gap-3 text-tenant-foreground/80">
              <dt>Phí vận chuyển</dt>
              <dd className="tabular-nums">
                {Number(order.shipping_total ?? 0) > 0
                  ? formatMoney(order.shipping_total)
                  : "Miễn phí"}
              </dd>
            </div>
          </>
        ) : null}
        <div className="flex items-baseline justify-between gap-3 border-t border-tenant-foreground/10 pt-2 text-base font-semibold text-tenant-foreground">
          <dt>Tổng cộng</dt>
          <dd className="tabular-nums">{formatMoney(order.grand_total)}</dd>
        </div>
      </dl>
    </section>
  );
}

export default function AccountOrderDetail({
  order,
}: {
  order: CustomerHistoryOrder;
}) {
  const detailQuery = useCustomerOrderDetailQuery(order.order_number);
  const actionsQuery = useCustomerOrderActionsQuery(order.order_number);
  const detail = detailQuery.data ?? order;
  const items = Array.isArray(detail.items) ? detail.items : [];
  const actions = actionsQuery.data;
  const detailUnavailable = detailQuery.isError && !detailQuery.data;

  return (
    <div className="space-y-4 sm:space-y-5" data-testid="account-order-detail">
      <header className="space-y-3 rounded-xl border border-tenant-foreground/10 bg-tenant-background p-3 sm:p-4">
        <OrderStatusSummary order={detail} />
        <section className="space-y-2" aria-label="Thao tác đơn hàng">
          {actionsQuery.isLoading ? (
            <div className="grid grid-cols-1 gap-2 sm:flex sm:flex-wrap sm:items-center">
              <AccountOrderBuyAgain items={items} />
              <span className="flex items-center gap-2 text-sm text-tenant-foreground/70">
                <Loader2
                  aria-hidden="true"
                  className="h-4 w-4 animate-spin text-tenant-foreground"
                />
                Đang tải thao tác đơn hàng
              </span>
            </div>
          ) : actionsQuery.isError || !actions ? (
            <div className="space-y-3">
              <div className="grid grid-cols-1 gap-2 sm:flex sm:flex-wrap sm:items-center">
                <AccountOrderBuyAgain items={items} />
              </div>
              <InlineError
                message="Không thể tải thao tác đơn hàng"
                onRetry={() => void actionsQuery.refetch()}
              />
            </div>
          ) : (
            <AccountOrderActions
              order={detail}
              actions={actions}
              leadingAction={<AccountOrderBuyAgain items={items} />}
            />
          )}
        </section>
      </header>

      {detailQuery.isLoading ? (
        <div className="flex items-center gap-2 text-sm text-tenant-foreground/70">
          <Loader2
            aria-hidden="true"
            className="h-4 w-4 animate-spin text-tenant-foreground"
          />
          Đang tải chi tiết đơn hàng
        </div>
      ) : detailUnavailable ? (
        <InlineError
          message="Không thể tải chi tiết đơn hàng"
          onRetry={() => void detailQuery.refetch()}
        />
      ) : (
        <div className="space-y-3 sm:space-y-4">
          <ShipmentProgress order={detail} />
          {detail.status === "cancelled" && detail.payment_method === "banking" &&
            <CancellationRefundPanel key={detail.order_number} orderNumber={detail.order_number} />}
          <section className="rounded-xl border border-tenant-foreground/10 bg-tenant-background p-3 sm:p-4">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-tenant-foreground">
              <Package aria-hidden="true" className="h-4 w-4 text-tenant-primary" />
              Sản phẩm đã đặt
            </h3>
            <div className="mt-3">
              <OrderLines items={items} />
            </div>
          </section>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-[minmax(0,1fr)_minmax(220px,260px)]">
            <ShippingPaymentSection order={detail} />
            <OrderTotals order={detail} />
          </div>
        </div>
      )}

      <AccountOrderAfterSales order={detail} />

      {actions ? (
        <AccountOrderRequestTracking order={detail} actions={actions} />
      ) : null}
    </div>
  );
}
