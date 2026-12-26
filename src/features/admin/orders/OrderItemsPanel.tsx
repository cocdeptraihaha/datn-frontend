"use client";

import { Package, ReceiptText } from "lucide-react";
import { formatMoney } from "@/lib/format";
import OrderProductThumbnail from "@/components/OrderProductThumbnail";
import { orderVariantLabel } from "@/lib/order-display";

const asItems = (value: unknown): Array<Record<string, unknown>> =>
  Array.isArray(value)
    ? value.filter(
        (item): item is Record<string, unknown> =>
          typeof item === "object" && item !== null && !Array.isArray(item),
      )
    : [];

const numberValue = (...values: unknown[]): number => {
  for (const value of values) {
    if (value === null || value === undefined || value === "") continue;
    const numeric = Number(value);
    if (Number.isFinite(numeric)) return numeric;
  }
  return 0;
};

export default function OrderItemsPanel({
  order,
}: {
  order: Record<string, unknown>;
}) {
  const items = asItems(order.items);
  const subtotal = numberValue(order.subtotal, 0);
  const discount = numberValue(order.discount_total, 0);
  const shipping = numberValue(order.shipping_total, order.shipping_fee, 0);
  const tax = numberValue(order.tax_amount, 0);
  const grandTotal = numberValue(order.grand_total, order.total_amount, 0);

  return (
    <section
      aria-label="Sản phẩm và thanh toán"
      className="overflow-hidden rounded-2xl border border-[var(--app-border)] bg-[var(--app-card)] text-[var(--app-card-foreground)] shadow-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--app-border)] px-4 py-3.5 sm:px-5 sm:py-4">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-[var(--app-card-foreground)]">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--app-accent)] text-[var(--app-accent-foreground)]">
            <Package className="h-4 w-4" aria-hidden="true" />
          </span>
          Sản phẩm
        </h2>
        <span className="rounded-full border border-[var(--app-border)] bg-[var(--app-muted)] px-2 py-0.5 text-[11px] font-semibold text-[var(--app-muted-foreground)]">
          {items.length} dòng
        </span>
      </div>

      {items.length === 0 ? (
        <p className="px-4 py-5 text-xs text-[var(--app-muted-foreground)] sm:px-5">
          Đơn hàng chưa có sản phẩm.
        </p>
      ) : (
        <ul className="divide-y divide-[var(--app-border)]">
          {items.map((item, index) => {
            const unitPrice = numberValue(item.unit_price, item.price, 0);
            const quantity = numberValue(item.quantity, 0);
            const lineTotal = numberValue(item.total, unitPrice * quantity);
            const name = String(item.product_name || item.name || "Sản phẩm");
            const variantTitle = orderVariantLabel(item);
            const sku = String(item.sku || "").trim();
            return (
              <li
                key={String(item.id ?? `item-${index}`)}
                className="flex flex-col gap-2 px-4 py-3.5 sm:flex-row sm:items-start sm:justify-between sm:gap-4 sm:px-5"
              >
                <div className="flex min-w-0 items-start gap-3">
                  <OrderProductThumbnail imageUrl={item.image_url} name={name} />
                  <div className="min-w-0">
                    <p className="break-words text-sm font-semibold text-[var(--app-card-foreground)]">
                      {name}
                    </p>
                    {variantTitle || sku ? (
                      <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[var(--app-muted-foreground)]">
                        {variantTitle ? (
                          <span className="break-words">{variantTitle}</span>
                        ) : null}
                        {sku ? (
                          <span>
                            SKU: <span className="font-mono">{sku}</span>
                          </span>
                        ) : null}
                      </p>
                    ) : null}
                  </div>
                </div>
                <div className="flex shrink-0 items-center justify-between gap-3 text-xs sm:flex-col sm:items-end sm:justify-start sm:gap-0.5 sm:text-right">
                  <span className="whitespace-nowrap tabular-nums text-[var(--app-muted-foreground)]">
                    {formatMoney(unitPrice)} × {quantity}
                  </span>
                  <span className="whitespace-nowrap text-sm font-semibold tabular-nums text-[var(--app-card-foreground)]">
                    {formatMoney(lineTotal)}
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <div className="border-t border-[var(--app-border)] bg-[var(--app-muted)]/50 px-4 py-4 sm:px-5">
        <dl className="ml-auto max-w-md space-y-2 text-sm">
          <div className="flex items-center justify-between gap-4 text-[var(--app-muted-foreground)]">
            <dt>Tạm tính</dt>
            <dd className="tabular-nums">{formatMoney(subtotal)}</dd>
          </div>
          {discount > 0 ? (
            <div className="flex items-center justify-between gap-4 text-[var(--app-muted-foreground)]">
              <dt>Giảm giá</dt>
              <dd className="tabular-nums">−{formatMoney(discount)}</dd>
            </div>
          ) : null}
          <div className="flex items-center justify-between gap-4 text-[var(--app-muted-foreground)]">
            <dt>Phí vận chuyển</dt>
            <dd className="tabular-nums">
              {shipping > 0 ? formatMoney(shipping) : "Miễn phí"}
            </dd>
          </div>
          {tax > 0 ? (
            <div className="flex items-center justify-between gap-4 text-[var(--app-muted-foreground)]">
              <dt>Thuế</dt>
              <dd className="tabular-nums">{formatMoney(tax)}</dd>
            </div>
          ) : null}
          <div className="flex items-center justify-between gap-4 border-t border-[var(--app-border)] pt-2.5">
            <dt className="flex items-center gap-1.5 font-semibold text-[var(--app-card-foreground)]">
              <ReceiptText
                className="h-4 w-4 text-[var(--app-muted-foreground)]"
                aria-hidden="true"
              />
              Tổng thanh toán
            </dt>
            <dd className="whitespace-nowrap text-lg font-bold tabular-nums text-[var(--app-primary)]">
              {formatMoney(grandTotal)}
            </dd>
          </div>
        </dl>
      </div>
    </section>
  );
}
