"use client";

import Link from "next/link";
import { useOptionalAdminAccess } from "@/components/admin/paymentOperations";
import { adminRefundHref, validRefundId } from "@/components/admin/RefundRecordLinks";
import { useRefundActions } from "@/features/admin/payments/refunds/useRefundActions";
import { afterSalesSecondaryButtonClass } from "./AfterSalesShared";
import type { AfterSalesRequestRow } from "./types";

export default function AfterSalesRefundRecordActions({
  row,
  tenantId,
  authoritative,
  busy = false,
  onChanged,
}: {
  row: AfterSalesRequestRow;
  tenantId: string;
  authoritative: boolean;
  busy?: boolean;
  onChanged: () => Promise<unknown>;
}) {
  const access = useOptionalAdminAccess();
  const actions = useRefundActions({ tenantId, refetchList: onChanged });
  const refund = row.refund;
  const refundId = validRefundId(refund?.id);
  if (!refund || refundId === null) return null;

  const currentTenant = access?.tenantId === tenantId && !access.loading && !access.switchingStoreId;
  const canViewVoucher = currentTenant && access.can("orders.view");
  const href = canViewVoucher ? adminRefundHref(refundId, tenantId) : null;
  const canResend = Boolean(
    href && authoritative && access?.role === "owner" &&
    row.status === "waiting_refund" && refund.status === "approved" &&
    refund.can_resend_recipient_link === true,
  );
  return (
    <div className="mt-2 space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        {href ? (
          <Link href={href} prefetch={false} className="font-semibold text-[var(--app-primary)] underline underline-offset-2">
            Mở hồ sơ hoàn tiền #{refundId}
          </Link>
        ) : <span>Phiếu hoàn tiền #{refundId}</span>}
        {canResend ? (
          <button type="button"
            onClick={() => void actions.resendRecipientLink({ id: refundId, can_resend_recipient_link: true })}
            disabled={busy || actions.busyId !== null}
            className={afterSalesSecondaryButtonClass}>
            {actions.resendingId === refundId ? "Đang gửi…" : "Gửi lại email nhận hoàn tiền"}
          </button>
        ) : null}
      </div>
      {canResend ? (
        <p className="text-[var(--app-muted-foreground)]">
          Đang chờ khách cung cấp tài khoản nhận tiền.
        </p>
      ) : null}
      {actions.actionError ? <p role="alert" className="text-[var(--app-danger)]">{actions.actionError}</p> : null}
    </div>
  );
}
