"use client";

import {
  CheckCircle2,
  Clock,
  Package,
  XCircle,
} from "lucide-react";

export function OrderDetailStatusBadge({ status }: { status: string }) {
  switch (status) {
    case "completed":
      return (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-[var(--app-success-bg)] text-[var(--app-success)]">
          <CheckCircle2 className="w-3 h-3 mr-1" /> Completed
        </span>
      );
    case "cancelled":
      return (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-[var(--app-danger-bg)] text-[var(--app-danger)]">
          <XCircle className="w-3 h-3 mr-1" /> Cancelled
        </span>
      );
    case "confirmed":
      return (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-[var(--app-info-bg)] text-[var(--app-info)]">
          <Package className="w-3 h-3 mr-1" /> Confirmed
        </span>
      );
    case "closed":
      return (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-[var(--app-muted)] text-[var(--app-card-foreground)]">
          <CheckCircle2 className="w-3 h-3 mr-1" /> Closed
        </span>
      );
    case "open":
    default:
      return (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-[var(--app-warning-bg)] text-[var(--app-warning)]">
          <Clock className="w-3 h-3 mr-1" /> Open
        </span>
      );
  }
}

export function OrderDetailFinancialBadge({ status }: { status: string }) {
  switch (status) {
    case "paid":
      return (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-[var(--app-success-bg)] text-[var(--app-success)]">
          Paid
        </span>
      );
    case "refunded":
      return (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-[var(--app-danger-bg)] text-[var(--app-danger)]">
          Refunded
        </span>
      );
    case "pending":
    default:
      return (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-[var(--app-warning-bg)] text-[var(--app-warning)]">
          Pending
        </span>
      );
  }
}

export function OrderDetailFulfillmentBadge({ status }: { status: string }) {
  switch (status) {
    case "shipped":
    case "fulfilled":
    case "delivered":
      return (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-[var(--app-info-bg)] text-[var(--app-info)] capitalize">
          {status}
        </span>
      );
    case "returned":
      return (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-[var(--app-muted)] text-[var(--app-card-foreground)]">
          Returned
        </span>
      );
    case "refused":
      return (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-[var(--app-danger-bg)] text-[var(--app-danger)]">
          Refused
        </span>
      );
    case "unfulfilled":
    default:
      return (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-[var(--app-warning-bg)] text-[var(--app-warning)]">
          Unfulfilled
        </span>
      );
  }
}

export const formatOrderMoney = (amount: number) =>
  new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
  }).format(amount);
