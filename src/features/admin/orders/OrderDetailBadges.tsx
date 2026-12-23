"use client";

import {
  FulfillmentStatusBadge,
  OrderStatusBadge,
  PaymentStatusBadge,
} from "@/components/admin/OrderStatusBadges";
import { formatMoney } from "@/lib/format";

export function OrderDetailStatusBadge({ status }: { status: string }) {
  return <OrderStatusBadge status={status} />;
}

export function OrderDetailFinancialBadge({ status }: { status: string }) {
  return <PaymentStatusBadge status={status} />;
}

export function OrderDetailFulfillmentBadge({ status }: { status: string }) {
  return <FulfillmentStatusBadge status={status} />;
}

export const formatOrderMoney = (amount: number | string | null | undefined) =>
  formatMoney(amount);
