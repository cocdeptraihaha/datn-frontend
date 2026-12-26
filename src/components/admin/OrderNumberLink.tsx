"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { useOptionalAdminAccess } from "./paymentOperations";
import { cn } from "@/lib/utils";

export function adminOrderHref(orderId: unknown): string | null {
  const number = typeof orderId === "number"
    ? orderId
    : typeof orderId === "string" && /^[1-9]\d*$/.test(orderId)
      ? Number(orderId)
      : NaN;
  return Number.isSafeInteger(number) && number > 0 ? `/admin/orders/${number}` : null;
}

type OrderNumberLinkProps = {
  orderId: number | string | null | undefined;
  orderNumber?: string | null;
  tenantId?: string | null;
  disabled?: boolean;
  fallback?: ReactNode;
  prefix?: string;
  className?: string;
  children?: ReactNode;
};

/** Merchant order links require an authoritative numeric ID and current shop permission. */
export default function OrderNumberLink({
  orderId,
  orderNumber,
  tenantId,
  disabled = false,
  fallback = "—",
  prefix = "",
  className,
  children,
}: OrderNumberLinkProps) {
  const access = useOptionalAdminAccess();
  const href = adminOrderHref(orderId);
  const label = orderNumber?.trim() || (href && orderId != null ? `#${orderId}` : "");
  const text = children ?? (label ? `${prefix}${label}` : fallback);
  const permitted = !disabled
    && !!access?.tenantId
    && !access.loading
    && !access.switchingStoreId
    && (tenantId === undefined || tenantId === access.tenantId)
    && typeof access.can === "function"
    && access.can("orders.view");
  if (!permitted || !href) return <span className={className}>{text}</span>;
  return (
    <Link
      href={href}
      prefetch={false}
      className={cn("rounded-sm font-semibold text-[var(--app-primary)] underline underline-offset-2 hover:text-[var(--app-primary-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]", className)}
    >
      {text}
    </Link>
  );
}
