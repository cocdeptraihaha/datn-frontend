"use client";

import Link from "next/link";
import { useOptionalAdminAccess, refundStatusLabel } from "./paymentOperations";
import { cn } from "@/lib/utils";

export function validRefundId(value: unknown): number | null {
  const id = typeof value === "number" ? value
    : typeof value === "string" && /^[1-9]\d*$/.test(value) ? Number(value) : NaN;
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

export function adminRefundHref(value: unknown, tenantId: string): string | null {
  const id = validRefundId(value);
  return id !== null && tenantId ? `/admin/payments/refunds?refund_id=${id}&tenant=${encodeURIComponent(tenantId)}` : null;
}

export function RefundRecordLink({
  refundId, label, className,
}: {
  refundId: unknown;
  label?: string;
  className?: string;
}) {
  const access = useOptionalAdminAccess();
  const id = validRefundId(refundId);
  if (id === null) return null;
  const href = access?.tenantId && !access.loading && !access.switchingStoreId
    && access.can("orders.view") ? adminRefundHref(id, access.tenantId) : null;
  if (!href) return null;
  return <Link
    href={href}
    prefetch={false}
    className={cn("rounded-sm font-semibold text-[var(--app-primary)] underline underline-offset-2 hover:text-[var(--app-primary-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]", className)}
  >
    {label ?? `Hoàn tiền #${id}`}
  </Link>;
}

export default function RefundRecordLinks({ refunds }: { refunds: unknown }) {
  const access = useOptionalAdminAccess();
  if (!access?.tenantId || access.loading || access.switchingStoreId || !access.can("orders.view") || !Array.isArray(refunds)) return null;
  const rows = refunds.flatMap((row: unknown) => {
    if (!row || typeof row !== "object" || Array.isArray(row)) return [];
    const record = row as Record<string, unknown>;
    const id = validRefundId(record.id);
    if (id === null) return [];
    return [{ id, status: typeof record.status === "string" ? record.status : undefined }];
  });
  const unique = [...new Map(rows.map(row => [row.id, row])).values()];
  if (unique.length === 0) return null;
  return <ul aria-label="Hồ sơ hoàn tiền của đơn" className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
    {unique.map(row => <li key={row.id} className="inline-flex flex-wrap items-center gap-1">
      <RefundRecordLink refundId={row.id} />
      {row.status ? <span className="text-[var(--app-muted-foreground)]">({refundStatusLabel(row.status)})</span> : null}
    </li>)}
  </ul>;
}
