"use client";

import { useMemo, useState } from "react";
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
  SA_BTN_SECONDARY,
  SA_FOCUS,
  SA_MUTED,
  StatusBadge,
} from "@/components/superadmin/ui";
import { cn } from "@/lib/utils";
import TransactionDetailPanel from "@/features/superadmin/transactions/TransactionDetailPanel";
import { formatAmount, formatDateTime } from "./format";
import type { InvoiceRow, ReconcilePayload } from "./types";
import RefundInvoiceDialog from "./RefundInvoiceDialog";

const transactionTypeLabel = (type?: string | null): string => {
  if (type === "refund") return "Hoàn phí";
  if (type === "payment" || !type) return "Thanh toán";
  return type;
};

export default function ReconcileInvoiceDialog({
  invoice,
  canManage,
  onRefunded,
  onClose,
  initialTransactionId = null,
  initialReconciliationId = null,
}: {
  invoice: InvoiceRow;
  canManage: boolean;
  onRefunded: () => void;
  onClose: () => void;
  initialTransactionId?: string | null;
  initialReconciliationId?: string | null;
}) {
  const reconcileQuery = useQuery({
    queryKey: ["superadmin", "invoices", "reconcile", String(invoice.id)],
    refetchOnMount: "always",
    queryFn: async () =>
      unwrapData<ReconcilePayload | null>(
        (await api.get(`${superadminEndpoint("invoices", invoice.id)}/reconcile`)).data,
      ) ?? null,
  });
  const [refundOpen, setRefundOpen] = useState(false);
  const [selectedTransactionId, setSelectedTransactionId] = useState<string | null>(
    initialTransactionId?.trim() || null,
  );
  const [selectedReconciliationId, setSelectedReconciliationId] = useState<string | null>(
    initialReconciliationId?.trim() || null,
  );
  const invoiceTenantId = invoice.tenant?.id ?? null;
  const transactions = useMemo(() => {
    const rows = reconcileQuery.data?.transactions ?? [];
    return rows.filter(
      (row) => row.platform_invoice_id === invoice.id && row.tenant_id === invoiceTenantId,
    );
  }, [reconcileQuery.data, invoice.id, invoiceTenantId]);
  const cases = useMemo(() => {
    const rows = reconcileQuery.data?.reconciliation_cases ?? [];
    return rows.filter(
      (row) => row.platform_invoice_id === invoice.id && row.tenant_id === invoiceTenantId,
    );
  }, [reconcileQuery.data, invoice.id, invoiceTenantId]);
  const selectedTransaction =
    transactions.find(
      (row) => selectedTransactionId !== null && String(row.id) === selectedTransactionId,
    ) ?? null;
  const selectedCaseId =
    selectedReconciliationId !== null &&
    cases.some((row) => row.id != null && String(row.id) === selectedReconciliationId)
      ? selectedReconciliationId
      : null;

  const detail = reconcileQuery.data?.invoice;
  const amount = Number(detail?.amount);
  const refunded = Number(detail?.refunded_amount);
  const refundTarget: InvoiceRow | null =
    canManage && !reconcileQuery.isError &&
    detail?.id === invoice.id && detail.status === "paid" && detail.environment === "sandbox" &&
    detail.amount != null && detail.refunded_amount != null &&
    Number.isFinite(amount) && Number.isFinite(refunded) && refunded >= 0 && amount > refunded
      ? { ...invoice, amount: detail.amount, refunded_amount: detail.refunded_amount }
      : null;

  if (refundOpen && refundTarget) {
    return (
      <RefundInvoiceDialog
        invoice={refundTarget}
        onClose={() => setRefundOpen(false)}
        onDone={() => {
          setRefundOpen(false);
          void reconcileQuery.refetch();
          onRefunded();
        }}
      />
    );
  }

  return (
    <Modal
      title={`Chi tiết hóa đơn ${invoice.invoice_number || `#${invoice.id}`}`}
      description="Thông tin hóa đơn, lịch sử giao dịch và lịch sử đối soát của hóa đơn."
      onClose={onClose}
      wide
    >
      {reconcileQuery.isLoading ? (
        <LoadingBlock label="Đang tải chi tiết hóa đơn…" />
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
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={reconcileQuery.data.status || "pending"} />
            <span className={cn("text-xs", SA_MUTED)}>
              Đã trả: {formatAmount(reconcileQuery.data.invoice?.amount)} · Đã hoàn:{" "}
              {formatAmount(reconcileQuery.data.invoice?.refunded_amount)}
            </span>
            {refundTarget ? (
              <button
                type="button"
                onClick={() => setRefundOpen(true)}
                disabled={reconcileQuery.isFetching}
                className={cn(SA_BTN_SECONDARY, "sm:ml-auto", SA_FOCUS)}
              >
                Ghi nhận hoàn phí
              </button>
            ) : null}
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
          <section aria-labelledby="invoice-transaction-history-heading" className="space-y-2">
            <h4 id="invoice-transaction-history-heading" className={cn("text-xs font-semibold uppercase tracking-wide", SA_MUTED)}>
              Lịch sử giao dịch
            </h4>
            {transactions.length === 0 ? (
              <EmptyBlock>Chưa có giao dịch nào cho hóa đơn này.</EmptyBlock>
            ) : (
              <ul className="space-y-2">
                {transactions.map((transaction) => {
                  const href = invoiceTransactionsHref(invoice.id, invoiceTenantId, {
                    transactionId: transaction.id,
                  });
                  const isSelected =
                    selectedTransactionId !== null && String(transaction.id) === selectedTransactionId;
                  return (
                    <li
                      key={transaction.id}
                      className={cn(
                        "rounded-lg border bg-[var(--sa-panel-raised)] px-3 py-2 text-sm",
                        isSelected ? "border-[var(--sa-accent)]" : "border-[var(--sa-border)]",
                      )}
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-medium">{transactionTypeLabel(transaction.type)}</span>
                        <StatusBadge status={transaction.status || "pending"} />
                        <span className="tabular-nums font-semibold">{formatAmount(transaction.amount)}</span>
                        <span className={cn("text-xs", SA_MUTED)}>
                          {transaction.gateway || "—"} · {transaction.environment || "—"}
                        </span>
                      </div>
                      <p className={cn("mt-1 text-xs", SA_MUTED)}>
                        {href ? (
                          <Link
                            href={href}
                            prefetch={false}
                            onClick={(event) => {
                              event.preventDefault();
                              setSelectedTransactionId(String(transaction.id));
                              setSelectedReconciliationId(null);
                            }}
                            aria-current={isSelected ? "true" : undefined}
                            className={cn("font-mono break-all text-[var(--sa-accent)] hover:underline", SA_FOCUS)}
                          >
                            {transaction.external_id || `#${transaction.id}`}
                          </Link>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedTransactionId(String(transaction.id));
                              setSelectedReconciliationId(null);
                            }}
                            aria-expanded={isSelected}
                            className={cn("font-mono break-all text-[var(--sa-accent)] hover:underline", SA_FOCUS)}
                          >
                            {transaction.external_id || `#${transaction.id}`}
                          </button>
                        )}{" "}
                        · Thời gian: {formatDateTime(transaction.created_at)}
                      </p>
                    </li>
                  );
                })}
              </ul>
            )}
            {selectedTransaction ? (
              <TransactionDetailPanel
                key={`detail-${selectedTransaction.id}`}
                transaction={selectedTransaction}
              />
            ) : null}
          </section>

          <section aria-labelledby="invoice-reconciliation-history-heading" className="space-y-2">
            <h4 id="invoice-reconciliation-history-heading" className={cn("text-xs font-semibold uppercase tracking-wide", SA_MUTED)}>
              Lịch sử đối soát
            </h4>
            {cases.length === 0 ? (
              <EmptyBlock>Chưa có bản ghi đối soát nào cho hóa đơn này.</EmptyBlock>
            ) : (
              <ul className="space-y-2">
                {cases.map((item) => {
                  const caseId = item.id != null ? String(item.id) : null;
                  const href = caseId
                    ? invoiceTransactionsHref(invoice.id, invoiceTenantId, { reconciliationId: caseId })
                    : null;
                  const isSelected = caseId !== null && selectedCaseId === caseId;
                  return (
                    <li
                      key={caseId ?? item.issue ?? ""}
                      aria-current={isSelected ? "true" : undefined}
                      className={cn(
                        "rounded-lg border bg-[var(--sa-panel-raised)] px-3 py-2 text-xs",
                        isSelected
                          ? "border-[var(--sa-accent)]"
                          : "border-[color:var(--sa-warning)]",
                      )}
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusBadge status={item.status || "open"} />
                        <span className="font-semibold">{item.issue || "Vấn đề"}</span>
                        {href && caseId ? (
                          <Link
                            href={href}
                            prefetch={false}
                            onClick={(event) => {
                              event.preventDefault();
                              setSelectedReconciliationId(caseId);
                              setSelectedTransactionId(null);
                            }}
                            aria-current={isSelected ? "true" : undefined}
                            className={cn("font-mono text-[var(--sa-accent)] hover:underline", SA_FOCUS)}
                          >
                            {`Vụ đối soát #${item.id}`}
                          </Link>
                        ) : caseId ? (
                          <span className="font-mono">{`Vụ đối soát #${item.id}`}</span>
                        ) : null}
                        <span className={SA_MUTED}>{item.provider || "sepay_sandbox"}</span>
                        {isSelected ? (
                          <span className="font-medium text-[var(--sa-accent)]">Đang chọn</span>
                        ) : null}
                      </div>
                      <p className={cn("mt-1", SA_MUTED)}>
                        Mong đợi: {formatAmount(item.expected_amount)} · Nhận:{" "}
                        {formatAmount(item.received_amount)} · Tạo: {formatDateTime(item.created_at)}
                      </p>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      )}
    </Modal>
  );
}
