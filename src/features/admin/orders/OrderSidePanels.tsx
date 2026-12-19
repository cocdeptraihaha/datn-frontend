"use client";

import { CreditCard, MapPin, User } from "lucide-react";

export default function OrderSidePanels({
  typedOrder,
}: {
  typedOrder: Record<string, unknown>;
}) {
  return (
    <>
      <div className="bg-[var(--app-card)] shadow rounded-lg border border-[var(--app-border)] p-6">
        <h2 className="text-lg font-medium text-[var(--app-card-foreground)] mb-4 flex items-center gap-2">
          <User className="w-5 h-5 text-[var(--app-muted-foreground)]" />
          Customer Details
        </h2>
        <div className="space-y-4">
          <div>
            <p className="text-sm font-medium text-[var(--app-card-foreground)]">
              {typedOrder.customer_name as string}
            </p>
            <p className="text-sm text-[var(--app-muted-foreground)]">
              {typedOrder.customer_email as string}
            </p>
            <p className="text-sm text-[var(--app-muted-foreground)]">
              {typedOrder.customer_phone as string}
            </p>
          </div>
        </div>
      </div>

      <div className="bg-[var(--app-card)] shadow rounded-lg border border-[var(--app-border)] p-6">
        <h2 className="text-lg font-medium text-[var(--app-card-foreground)] mb-4 flex items-center gap-2">
          <MapPin className="w-5 h-5 text-[var(--app-muted-foreground)]" />
          Shipping Address
        </h2>
        <div className="text-sm text-[var(--app-muted-foreground)] space-y-1">
          <p className="font-medium text-[var(--app-card-foreground)]">
            {((typedOrder.shipping_address as Record<string, unknown>)
              ?.name as string) || (typedOrder.customer_name as string)}
          </p>
          <p>
            {((typedOrder.shipping_address as Record<string, unknown>)
              ?.address as string) ||
              (typedOrder.shipping_address_line1 as string)}
          </p>
          <p>
            {[
              (typedOrder.shipping_address as Record<string, unknown>)
                ?.city as string,
              (typedOrder.shipping_address as Record<string, unknown>)
                ?.province as string,
              (typedOrder.shipping_address as Record<string, unknown>)
                ?.country as string,
            ]
              .filter(Boolean)
              .join(", ")}
          </p>
          {!!(typedOrder.shipping_address as Record<string, unknown>)?.phone && (
            <p>
              {String(
                (typedOrder.shipping_address as Record<string, unknown>)
                  ?.phone || "",
              )}
            </p>
          )}
        </div>
      </div>

      <div className="bg-[var(--app-card)] shadow rounded-lg border border-[var(--app-border)] p-6">
        <h2 className="text-lg font-medium text-[var(--app-card-foreground)] mb-4 flex items-center gap-2">
          <CreditCard className="w-5 h-5 text-[var(--app-muted-foreground)]" />
          Payment Details
        </h2>
        <div className="text-sm space-y-2">
          <div className="flex justify-between">
            <span className="text-[var(--app-muted-foreground)]">Method</span>
            <span className="font-medium text-[var(--app-card-foreground)] uppercase">
              {(typedOrder.payment_method as string) || "COD"}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-[var(--app-muted-foreground)]">Status</span>
            <span className="font-medium text-[var(--app-card-foreground)] capitalize">
              {(typedOrder.payment_status as string) || "Pending"}
            </span>
          </div>
        </div>
      </div>
    </>
  );
}
