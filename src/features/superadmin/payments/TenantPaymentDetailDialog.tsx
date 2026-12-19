"use client";

import { useQuery } from "@tanstack/react-query";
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
  Notice,
  Panel,
  SA_MUTED,
  StatusBadge,
} from "@/components/superadmin/ui";
import { formatMoney } from "@/lib/format";
import { cn } from "@/lib/utils";
import { connectionState, paymentDateTime, type TenantPaymentRow } from "./types";

function TenantPaymentDetailBody({ row }: { row: TenantPaymentRow }) {
  const stats = row.stats ?? {};
  const connection = row.connection ?? {};
  const issues = stats.reconciliation_issues ?? [];
  const failures = stats.webhook_failure_samples ?? [];
  return (
    <div className="space-y-4">
      {row.available === false ? (
        <Notice tone="danger" title="Không đọc được dữ liệu cửa hàng">
          {row.error || "Schema cửa hàng chưa sẵn sàng hoặc lỗi truy vấn."}
        </Notice>
      ) : null}

      <Panel title="Kết nối Bank Hub" className="bg-[var(--sa-panel-raised)]">
        <dl className="grid gap-2 text-sm sm:grid-cols-2">
          <div className="flex justify-between gap-2">
            <dt className={SA_MUTED}>Trạng thái</dt>
            <dd><StatusBadge status={connectionState(row)} /></dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className={SA_MUTED}>Ngân hàng</dt>
            <dd>{connection.bank_name || "—"}</dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className={SA_MUTED}>Tài khoản (4 số cuối)</dt>
            <dd className="font-mono">{connection.account_last_four ? `••••${connection.account_last_four}` : "—"}</dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className={SA_MUTED}>Môi trường</dt>
            <dd>{connection.environment || "sandbox"}</dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className={SA_MUTED}>Kiểm tra số dư gần nhất</dt>
            <dd>{paymentDateTime(connection.balances_checked_at)}</dd>
          </div>
        </dl>
        <p className={cn("mt-2 text-xs", SA_MUTED)}>Không hiển thị secret đầy đủ hay số tài khoản đầy đủ; backend chỉ trả 4 số cuối.</p>
      </Panel>

      <dl className="grid gap-2 text-sm sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-lg bg-[var(--sa-panel-raised)] px-3 py-2">
          <dt className={cn("text-xs", SA_MUTED)}>Giao dịch Bank Hub</dt>
          <dd className="mt-0.5 font-semibold tabular-nums">
            {stats.bank_payments_total ?? 0} (đã trả {stats.bank_payments_paid ?? 0})
          </dd>
        </div>
        <div className="rounded-lg bg-[var(--sa-panel-raised)] px-3 py-2">
          <dt className={cn("text-xs", SA_MUTED)}>Tổng tiền đơn đã trả</dt>
          <dd className="mt-0.5 font-semibold tabular-nums">{formatMoney(stats.bank_payments_amount_dong ?? 0)}</dd>
        </div>
        <div className="rounded-lg bg-[var(--sa-panel-raised)] px-3 py-2">
          <dt className={cn("text-xs", SA_MUTED)}>Sự kiện thanh toán</dt>
          <dd className="mt-0.5 text-xs">
            Sandbox: {stats.sandbox_payment_events ?? 0} · Thật: {stats.real_payment_events ?? 0}
          </dd>
        </div>
        <div className="rounded-lg bg-[var(--sa-panel-raised)] px-3 py-2">
          <dt className={cn("text-xs", SA_MUTED)}>Webhook lỗi</dt>
          <dd className="mt-0.5 font-semibold tabular-nums">{stats.webhook_failures ?? 0}</dd>
        </div>
      </dl>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Đối soát mở" description={`${stats.reconciliations_open ?? 0} mở · ${stats.reconciliations_resolved ?? 0} đã xử lý`}>
          {issues.length === 0 ? (
            <EmptyBlock>Không có vấn đề đối soát.</EmptyBlock>
          ) : (
            <ul className="space-y-2">
              {issues.map((issue, index) => (
                <li key={index} className="rounded-lg border border-[var(--sa-border)] bg-[var(--sa-panel-raised)] px-3 py-2 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge status={issue.status || "pending"} />
                    <span className="font-medium">{issue.issue || "Vấn đề"}</span>
                    {issue.source ? <span className={SA_MUTED}>Nguồn: {issue.source}</span> : null}
                  </div>
                  <p className={cn("mt-1", SA_MUTED)}>
                    Mong đợi: {formatMoney(issue.expected_dong ?? 0)} · Nhận: {formatMoney(issue.received_dong ?? 0)} · {paymentDateTime(issue.created_at)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel title="Mẫu webhook lỗi">
          {failures.length === 0 ? (
            <EmptyBlock>Không có webhook lỗi.</EmptyBlock>
          ) : (
            <ul className="space-y-2">
              {failures.map((failure, index) => (
                <li key={failure.id ?? index} className="rounded-lg border border-[var(--sa-border)] bg-[var(--sa-panel-raised)] px-3 py-2 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge status="failed" label={failure.status || "failed"} />
                    <span>HTTP {failure.response_code ?? "—"}</span>
                    <span className={SA_MUTED}>{paymentDateTime(failure.created_at)}</span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  );
}

export default function TenantPaymentDetailDialog({
  row,
  onClose,
}: {
  row: TenantPaymentRow;
  onClose: () => void;
}) {
  const detailQuery = useQuery({
    queryKey: ["superadmin", "payment-monitoring", "detail", String(row.tenant?.id ?? "")],
    queryFn: async () =>
      unwrapData<TenantPaymentRow | null>(
        (await api.get(superadminEndpoint("payment-monitoring", row.tenant?.id ?? ""))).data,
      ) ?? null,
    enabled: Boolean(row.tenant?.id),
  });

  return (
    <Modal
      title={`Thanh toán cửa hàng: ${row.tenant?.name || row.tenant?.id || "—"}`}
      description="Chi tiết kết nối, số liệu giao dịch và đối soát (payload đã che dữ liệu nhạy cảm)."
      onClose={onClose}
      wide
    >
      {detailQuery.isLoading ? (
        <LoadingBlock label="Đang tải chi tiết thanh toán…" />
      ) : detailQuery.isError ? (
        isApiUnavailable(detailQuery.error) ? (
          <ApiUnavailableBlock
            endpoint={`GET /superadmin/payment-monitoring/${row.tenant?.id}`}
            onRetry={() => void detailQuery.refetch()}
            retrying={detailQuery.isFetching}
          />
        ) : (
          <ErrorBlock error={detailQuery.error} onRetry={() => void detailQuery.refetch()} retrying={detailQuery.isFetching} />
        )
      ) : !detailQuery.data ? (
        <EmptyBlock>Không có dữ liệu chi tiết.</EmptyBlock>
      ) : (
        <TenantPaymentDetailBody row={detailQuery.data} />
      )}
    </Modal>
  );
}
