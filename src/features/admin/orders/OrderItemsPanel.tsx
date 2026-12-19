"use client";

import { CreditCard, Package } from "lucide-react";
import OrderInvoicePanel from "@/components/admin/OrderInvoicePanel";
import OrderRefundPanel from "@/components/admin/OrderRefundPanel";
import type {
  InvoiceOrderLike,
  RefundOrderLike,
} from "@/components/admin/paymentOperations";
import { formatOrderMoney } from "./OrderDetailBadges";

export default function OrderItemsPanel({
  typedOrder,
}: {
  typedOrder: Record<string, unknown>;
}) {
  return (
    <>
      <div className="bg-[var(--app-card)] shadow rounded-lg overflow-hidden border border-[var(--app-border)]">
        <div className="px-6 py-4 border-b border-[var(--app-border)]">
          <h2 className="text-lg font-medium text-[var(--app-card-foreground)] flex items-center gap-2">
            <Package className="w-5 h-5 text-[var(--app-muted-foreground)]" />
            Order Items
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-[var(--app-border)]">
            <thead className="bg-[var(--app-muted)]">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-[var(--app-muted-foreground)] uppercase tracking-wider">
                  Product
                </th>
                <th className="px-6 py-3 text-right text-xs font-medium text-[var(--app-muted-foreground)] uppercase tracking-wider">
                  Price
                </th>
                <th className="px-6 py-3 text-right text-xs font-medium text-[var(--app-muted-foreground)] uppercase tracking-wider">
                  Qty
                </th>
                <th className="px-6 py-3 text-right text-xs font-medium text-[var(--app-muted-foreground)] uppercase tracking-wider">
                  Total
                </th>
              </tr>
            </thead>
            <tbody className="bg-[var(--app-card)] divide-y divide-[var(--app-border)]">
              {(typedOrder.items as Array<Record<string, unknown>>)?.map(
                (item: Record<string, unknown>) => (
                  <tr key={item.id as string}>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center">
                        <div className="ml-4">
                          <div className="text-sm font-medium text-[var(--app-card-foreground)]">
                            {String(item.product_name || item.name || "")}
                          </div>
                          {!!item.variant_title && (
                            <div className="text-sm text-[var(--app-muted-foreground)]">
                              {String(item.variant_title || "")}
                            </div>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm text-[var(--app-muted-foreground)]">
                      {formatOrderMoney(
                        (item.unit_price || item.price) as number,
                      )}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm text-[var(--app-muted-foreground)]">
                      x{Number(item.quantity || 0)}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium text-[var(--app-card-foreground)]">
                      {formatOrderMoney(
                        ((item.unit_price || item.price) as number) *
                          (item.quantity as number),
                      )}
                    </td>
                  </tr>
                ),
              )}
            </tbody>
          </table>
        </div>
      </div>

      {Array.isArray(typedOrder.returns) &&
      typedOrder.returns.length > 0 ? (
        <div className="bg-[var(--app-card)] shadow rounded-lg border border-[var(--app-border)] p-6">
          <h2 className="text-lg font-medium text-[var(--app-card-foreground)] mb-4">
            Returns
          </h2>
          <div className="space-y-4">
            {(typedOrder.returns as Array<Record<string, unknown>>).map(
              (ret) => (
                <div
                  key={ret.id as number}
                  className="rounded-lg border border-[var(--app-border)] p-4"
                >
                  <div className="flex justify-between text-sm">
                    <span className="text-[var(--app-card-foreground)]">
                      {String(ret.reason ?? "")}
                    </span>
                    <span className="font-medium text-[var(--app-card-foreground)]">
                      {String(ret.status ?? "")}
                    </span>
                  </div>
                  {Array.isArray(ret.images) && ret.images.length > 0 ? (
                    <div className="mt-2 flex flex-wrap gap-2">
                      {(ret.images as Array<{ id: number; url: string }>).map(
                        (image) => (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            key={image.id}
                            src={image.url}
                            alt="Ảnh đổi trả"
                            className="h-16 w-16 rounded-md border border-[var(--app-border)] object-cover"
                          />
                        ),
                      )}
                    </div>
                  ) : null}
                </div>
              ),
            )}
          </div>
        </div>
      ) : null}

      <div className="bg-[var(--app-card)] shadow rounded-lg border border-[var(--app-border)] p-6">
        <h2 className="text-lg font-medium text-[var(--app-card-foreground)] mb-4 flex items-center gap-2">
          <CreditCard className="w-5 h-5 text-[var(--app-muted-foreground)]" />
          Financial Summary
        </h2>
        <div className="space-y-3">
          <div className="flex justify-between text-sm text-[var(--app-muted-foreground)]">
            <span>Subtotal</span>
            <span>{formatOrderMoney((typedOrder.subtotal as number) || 0)}</span>
          </div>
          <div className="flex justify-between text-sm text-[var(--app-muted-foreground)]">
            <span>Shipping</span>
            <span>
              {formatOrderMoney((typedOrder.shipping_fee as number) || 0)}
            </span>
          </div>
          <div className="flex justify-between text-sm text-[var(--app-muted-foreground)]">
            <span>Tax</span>
            <span>
              {formatOrderMoney((typedOrder.tax_amount as number) || 0)}
            </span>
          </div>
          <div className="pt-3 border-t border-[var(--app-border)] flex justify-between font-medium text-[var(--app-card-foreground)]">
            <span>Total</span>
            <span className="text-lg">
              {formatOrderMoney((typedOrder.total_amount as number) || 0)}
            </span>
          </div>
        </div>
      </div>

      <OrderInvoicePanel order={typedOrder as unknown as InvoiceOrderLike} />
      <OrderRefundPanel order={typedOrder as unknown as RefundOrderLike} />
    </>
  );
}
