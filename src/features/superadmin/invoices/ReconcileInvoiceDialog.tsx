"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { invoiceTransactionsHref } from "@/lib/superadmin/billingLinks";
import api from "@/lib/api";
import { unwrapData } from "@/lib/apiEnvelope";
import { isApiUnavailable } from "@/lib/superadmin/api";
import { superadminEndpoint } from "@/lib/superadmin/contract";
import {
  ApiUnavailableBlock,
  EmptyBlock,
  ErrorBlock,
  LoadingBlock,
  Modal,
  SA_FOCUS,
  SA_MUTED,
  StatusBadge,
} from "@/components/superadmin/ui";
import { cn } from "@/lib/utils";
import { formatAmount, formatDateTime } from "./format";
import type { InvoiceRow, ReconcilePayload } from "./types";

export default function ReconcileInvoiceDialog({
  invoice,
  onClose,
}: {
  invoice: InvoiceRow;
  onClose: () => void;
}) {
  const reconcileQuery = useQuery({
    queryKey: ["superadmin", "invoices", "reconcile", String(invoice.id)],
    queryFn: async () =>
      unwrapData<ReconcilePayload | null>(
        (await api.get(`${superadminEndpoint("invoices", invoice.id)}/reconcile`)).data,
      ) ?? null,
  });

  return (
    <Modal
      title={`Đối soát hóa đơn ${invoice.invoice_number || `#${invoice.id}`}`}
      description="Đối chiếu tổng thanh toán/hoàn phí với số tiền hóa đơn."
      onClose={onClose}
      wide
    >
      {reconcileQuery.isLoading ? (
        <LoadingBlock label="Đang đối soát…" />
      ) : reconcileQuery.isError ? (
        isApiUnavailable(reconcileQuery.error) ? (
          <ApiUnavailableBlock
            endpoint={`GET /superadmin/invoices/${invoice.id}/reconcile`}
            onRetry={() => void reconcileQuery.refetch()}
            retrying={reconcileQuery.isFetching}
          />
        ) : (
          <ErrorBlock error={reconcileQuery.error} onRetry={() => void reconcileQuery.refetch()} retrying={reconcileQuery.isFetching} />
        )
      ) : !reconcileQuery.data ? (
        <EmptyBlock>Không có dữ liệu đối soát.</EmptyBlock>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={reconcileQuery.data.status || "pending"} />
            <span className={cn("text-xs", SA_MUTED)}>
              Đã trả: {formatAmount(reconcileQuery.data.invoice?.amount)} · Đã hoàn:{" "}
              {formatAmount(reconcileQuery.data.invoice?.refunded_amount)}
            </span>
          </div>
          <dl className="grid gap-2 sm:grid-cols-3">
            <div className="rounded-lg bg-[var(--sa-panel-raised)] px-3 py-2">
              <dt className={cn("text-xs", SA_MUTED)}>Tổng thanh toán</dt>
              <dd className="mt-0.5 font-semibold tabular-nums">{formatAmount(reconcileQuery.data.totals?.payments)}</dd>
            </div>
            <div className="rounded-lg bg-[var(--sa-panel-raised)] px-3 py-2">
              <dt className={cn("text-xs", SA_MUTED)}>Tổng hoàn</dt>
              <dd className="mt-0.5 font-semibold tabular-nums">{formatAmount(reconcileQuery.data.totals?.refunds)}</dd>
            </div>
            <div className="rounded-lg bg-[var(--sa-panel-raised)] px-3 py-2">
              <dt className={cn("text-xs", SA_MUTED)}>Thực thu ròng</dt>
              <dd className="mt-0.5 font-semibold tabular-nums">{formatAmount(reconcileQuery.data.totals?.net)}</dd>
            </div>
          </dl>
          {(reconcileQuery.data.transactions ?? []).length === 0 ? (
            <EmptyBlock>Chưa có giao dịch nào cho hóa đơn này.</EmptyBlock>
          ) : (
            <ul className="space-y-2">
              {(reconcileQuery.data.transactions ?? []).map((transaction) => {
                const href = transaction.platform_invoice_id === invoice.id && transaction.tenant_id === invoice.tenant?.id
                  ? invoiceTransactionsHref(invoice.id, invoice.tenant?.id, { transactionId: transaction.id })
                  : null;
                return (
                <li key={transaction.id} className="rounded-lg border border-[var(--sa-border)] bg-[var(--sa-panel-raised)] px-3 py-2 text-sm">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs">{transaction.type || "payment"}</span>
                    <StatusBadge status={transaction.status || "pending"} />
                    <span className="tabular-nums font-semibold">{formatAmount(transaction.amount)}</span>
                    <span className={cn("text-xs", SA_MUTED)}>{transaction.gateway || "—"} · {transaction.environment || "—"}</span>
                  </div>
                  <p className={cn("mt-1 text-xs", SA_MUTED)}>
                    {href ? (
                      <Link href={href} prefetch={false} className={cn("font-mono break-all text-[var(--sa-accent)] hover:underline", SA_FOCUS)}>
                        {transaction.external_id || `#${transaction.id}`}
                      </Link>
                    ) : transaction.external_id || `#${transaction.id}`} · {formatDateTime(transaction.created_at)}
                  </p>
                </li>
                );
              })}
            </ul>
          )}
          {(reconcileQuery.data.reconciliation_cases ?? []).length > 0 ? (
            <div>
              <h3 className={cn("mb-2 text-xs font-semibold uppercase tracking-wide", SA_MUTED)}>
                Vụ đối soát
              </h3>
              <ul className="space-y-2">
                {(reconcileQuery.data.reconciliation_cases ?? []).map((item) => {
                  const href = item.id != null && item.platform_invoice_id === invoice.id && item.tenant_id === invoice.tenant?.id
                    ? invoiceTransactionsHref(invoice.id, invoice.tenant?.id, { reconciliationId: item.id })
                    : null;
                  return (
                  <li
                    key={String(item.id ?? item.issue ?? "")}
                    className="rounded-lg border border-[color:var(--sa-warning)] bg-[var(--sa-panel-raised)] px-3 py-2 text-xs"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge status={item.status || "open"} />
                      <span className="font-semibold">{item.issue || "Vấn đề"}</span>
                      {href ? <Link href={href} prefetch={false} className={cn("font-mono text-[var(--sa-accent)] hover:underline", SA_FOCUS)}>Vụ đối soát #{item.id}</Link> : null}
                      <span className={SA_MUTED}>{item.provider || "sepay_sandbox"}</span>
                    </div>
                    <p className={cn("mt-1", SA_MUTED)}>
                      Mong đợi: {formatAmount(item.expected_amount)} · Nhận:{" "}
                      {formatAmount(item.received_amount)} · Tạo: {formatDateTime(item.created_at)}
                    </p>
                  </li>
                  );
                })}
              </ul>
            </div>
          ) : null}
        </div>
      )}
    </Modal>
  );
}
