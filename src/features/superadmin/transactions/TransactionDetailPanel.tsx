"use client";

import { useQuery } from "@tanstack/react-query";
import PlatformInvoiceLink from "@/components/superadmin/PlatformInvoiceLink";
import api from "@/lib/api";
import { unwrapData } from "@/lib/apiEnvelope";
import { isApiUnavailable } from "@/lib/superadmin/api";
import { superadminEndpoint } from "@/lib/superadmin/contract";
import {
  ApiUnavailableBlock,
  EmptyBlock,
  ErrorBlock,
  LoadingBlock,
  SA_MUTED,
  StatusBadge,
} from "@/components/superadmin/ui";
import { formatMoney } from "@/lib/format";
import { cn } from "@/lib/utils";
import EnvironmentBadge from "./EnvironmentBadge";
import { transactionDateTime, type TransactionDetail, type TransactionRow } from "./types";

export default function TransactionDetailPanel({ transaction }: { transaction: TransactionRow }) {
  const detailQuery = useQuery({
    queryKey: ["superadmin", "transactions", "detail", String(transaction.id)],
    queryFn: async () =>
      unwrapData<TransactionDetail | null>(
        (await api.get(superadminEndpoint("transactions", transaction.id))).data,
      ) ?? null,
  });
  const headingId = `transaction-detail-${transaction.id}`;
  return (
    <section
      aria-labelledby={headingId}
      className="rounded-lg border border-[var(--sa-border)] bg-[var(--sa-panel)] p-3"
    >
      <h5 id={headingId} className="text-sm font-semibold text-[var(--sa-text)]">
        Chi tiết giao dịch {transaction.external_id || `#${transaction.id}`}
      </h5>
      <p className={cn("mt-1 text-xs", SA_MUTED)}>Payload đã được backend che thông tin nhạy cảm.</p>
      <div className="mt-3">
        {detailQuery.isLoading ? (
          <LoadingBlock label="Đang tải chi tiết giao dịch…" />
        ) : detailQuery.isError ? (
          isApiUnavailable(detailQuery.error) ? (
            <ApiUnavailableBlock
              endpoint={`GET /superadmin/transactions/${transaction.id}`}
              onRetry={() => void detailQuery.refetch()}
              retrying={detailQuery.isFetching}
            />
          ) : (
            <ErrorBlock error={detailQuery.error} onRetry={() => void detailQuery.refetch()} retrying={detailQuery.isFetching} />
          )
        ) : !detailQuery.data ? (
          <EmptyBlock>Không có dữ liệu chi tiết.</EmptyBlock>
        ) : (
          <div className="space-y-4">
            <dl className="grid gap-2 text-sm sm:grid-cols-2">
              <div><dt className={cn("text-xs", SA_MUTED)}>Mã ngoài</dt><dd className="mt-0.5 break-all font-mono text-xs">{detailQuery.data.external_id || "—"}</dd></div>
              <div><dt className={cn("text-xs", SA_MUTED)}>Loại</dt><dd className="mt-0.5">{detailQuery.data.type === "refund" ? "Hoàn phí" : "Thanh toán"}</dd></div>
              <div><dt className={cn("text-xs", SA_MUTED)}>Cửa hàng</dt><dd className="mt-0.5 font-mono text-xs">{detailQuery.data.tenant_id || "—"}</dd></div>
              <div><dt className={cn("text-xs", SA_MUTED)}>Hóa đơn</dt><dd className="mt-0.5"><PlatformInvoiceLink invoiceId={detailQuery.data.platform_invoice_id} tenantId={detailQuery.data.tenant_id} /></dd></div>
              <div><dt className={cn("text-xs", SA_MUTED)}>Số tiền</dt><dd className="mt-0.5 font-semibold tabular-nums">{formatMoney(detailQuery.data.amount)}</dd></div>
              <div><dt className={cn("text-xs", SA_MUTED)}>Trạng thái</dt><dd className="mt-0.5"><StatusBadge status={detailQuery.data.status || "pending"} /></dd></div>
              <div><dt className={cn("text-xs", SA_MUTED)}>Môi trường</dt><dd className="mt-0.5"><EnvironmentBadge environment={detailQuery.data.environment} /></dd></div>
              <div><dt className={cn("text-xs", SA_MUTED)}>Tạo lúc</dt><dd className="mt-0.5">{transactionDateTime(detailQuery.data.created_at)}</dd></div>
            </dl>
            {detailQuery.data.payload ? (
              <details className="rounded-lg border border-[var(--sa-border)] bg-[var(--sa-panel-raised)] p-3">
                <summary className="cursor-pointer text-xs font-medium">Payload (đã che dữ liệu nhạy cảm)</summary>
                <pre className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap break-all text-[11px]">
                  {typeof detailQuery.data.payload === "string"
                    ? detailQuery.data.payload
                    : JSON.stringify(detailQuery.data.payload, null, 2)}
                </pre>
              </details>
            ) : null}
          </div>
        )}
      </div>
    </section>
  );
}
