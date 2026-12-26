"use client";

import Link from "next/link";
import { platformInvoiceHref } from "@/lib/superadmin/billingLinks";
import { SA_FOCUS } from "@/components/superadmin/ui";
import { cn } from "@/lib/utils";

export default function PlatformInvoiceLink({
  invoiceId,
  tenantId,
  prefix = "#",
  className,
}: {
  invoiceId?: number | string | null;
  tenantId?: string | null;
  prefix?: string;
  className?: string;
}) {
  if (invoiceId == null || invoiceId === "") return <span className={className}>—</span>;
  const label = `${prefix}${invoiceId}`;
  const href = platformInvoiceHref(invoiceId, tenantId);
  return href ? (
    <Link href={href} prefetch={false} className={cn("break-words font-mono text-xs text-[var(--sa-accent)] underline-offset-2 hover:underline", SA_FOCUS, className)}>
      {label}
    </Link>
  ) : <span className={cn("break-words font-mono text-xs", className)}>{label}</span>;
}
