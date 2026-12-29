"use client";

import { RotateCcw } from "lucide-react";
import RefundActionDialog from "@/components/admin/RefundActionDialog";
import RefundRequestRow from "@/features/admin/payments/refunds/RefundRequestRow";
import { useRefundActions } from "@/features/admin/payments/refunds/useRefundActions";
import {
  isAfterSaleLinkedRefund,
  useOptionalAdminAccess,
  type RefundOrderLike,
} from "@/components/admin/paymentOperations";

export default function OrderRefundPanel({
  order,
  onChanged,
}: {
  order: RefundOrderLike;
  onChanged?: () => void | Promise<void>;
}) {
  const access = useOptionalAdminAccess();
  if (!access?.tenantId || access.loading || access.switchingStoreId) return null;
  return (
    <OrderRefundPanelContent key={`${access.tenantId}:${order.id}`} tenantId={access.tenantId} order={order} onChanged={onChanged} />
  );
}

function OrderRefundPanelContent({
  tenantId,
  order,
  onChanged,
}: {
  tenantId: string;
  order: RefundOrderLike;
  onChanged?: () => void | Promise<void>;
}) {
  const access = useOptionalAdminAccess();
  const canView = access?.can("orders.view") ?? false;
  const isOwner = access?.role === "owner";
  const refunds = Array.isArray(order.refunds) ? order.refunds : [];
  // Refunds created by an after-sales request are already represented by the
  // request row above; showing them again would duplicate money controls.
  const unlinkedRefunds = refunds.filter(
    (row) => !isAfterSaleLinkedRefund(row),
  );
  const actions = useRefundActions({
    tenantId,
    refetchList: async () => {
      await onChanged?.();
    },
  });

  if (!access || !canView || unlinkedRefunds.length === 0) return null;

  return (
    <section
      aria-label="Hoàn tiền thủ công"
      className="overflow-hidden rounded-xl border border-[var(--app-border)] bg-[var(--app-card)] text-[var(--app-card-foreground)]"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--app-border)] bg-[var(--app-muted)] px-3 py-2.5 sm:px-4">
        <h5 className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-[var(--app-muted-foreground)]">
          <RotateCcw className="h-3.5 w-3.5 text-[var(--app-primary)]" aria-hidden="true" />
          Hoàn tiền thủ công
          <span className="rounded-full border border-[var(--app-border)] bg-[var(--app-card)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--app-card-foreground)]">
            {unlinkedRefunds.length}
          </span>
        </h5>
      </div>

      {actions.actionError ? (
        <p
          role="alert"
          className="border-b border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] px-3 py-2 text-xs text-[var(--app-danger)] sm:px-4"
        >
          {actions.actionError}
        </p>
      ) : null}

      <div className="divide-y divide-[var(--app-border)]">
        {unlinkedRefunds.map((row, index) => (
          <RefundRequestRow
            key={row.id ?? `refund-${index}`}
            row={row}
            isOwner={isOwner}
            embedded
            busyId={actions.busyId}
            resendingId={actions.resendingId}
            onResend={(target) => void actions.resendRecipientLink(target)}
            onApprove={(target) => void actions.approve(target)}
            onAction={(kind, target) =>
              actions.setActionTarget({ kind, row: target })
            }
          />
        ))}
      </div>

      {actions.actionTarget ? (
        <RefundActionDialog
          tenantId={tenantId}
          kind={actions.actionTarget.kind}
          refund={actions.actionTarget.row}
          onClose={actions.closeAction}
          onSuccess={async () => {
            actions.closeAction();
            await onChanged?.();
          }}
        />
      ) : null}
    </section>
  );
}
