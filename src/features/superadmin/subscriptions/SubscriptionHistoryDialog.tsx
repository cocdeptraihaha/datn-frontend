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
  SA_MUTED,
  StatusBadge,
} from "@/components/superadmin/ui";
import { cn } from "@/lib/utils";
import {
  formatSubscriptionDate,
  historyStatusLabel,
  type HistoryEntry,
  type SubscriptionRow,
} from "./types";

export default function SubscriptionHistoryDialog({
  subscription,
  onClose,
}: {
  subscription: SubscriptionRow;
  onClose: () => void;
}) {
  const historyQuery = useQuery({
    queryKey: ["superadmin", "tenants", "subscriptions", String(subscription.tenant?.id ?? ""), String(subscription.id)],
    queryFn: async () => {
      const tenantId = subscription.tenant?.id;
      if (!tenantId) return [];
      return (
        unwrapData<HistoryEntry[] | null>(
          (await api.get(`${superadminEndpoint("tenants", tenantId)}/subscriptions`)).data,
        ) ?? []
      );
    },
    enabled: Boolean(subscription.tenant?.id),
  });

  return (
    <Modal
      title={`Lịch sử đăng ký #${subscription.id}`}
      description="Các bản ghi thay đổi gói, gia hạn, hủy và hết hạn."
      onClose={onClose}
      wide
    >
      {historyQuery.isLoading ? (
        <LoadingBlock label="Đang tải lịch sử đăng ký…" />
      ) : !subscription.tenant?.id ? (
        <EmptyBlock>Đăng ký chưa gắn cửa hàng nên không có lịch sử theo cửa hàng.</EmptyBlock>
      ) : historyQuery.isError ? (
        isApiUnavailable(historyQuery.error) ? (
          <ApiUnavailableBlock
            endpoint={`GET /superadmin/tenants/${subscription.tenant.id}/subscriptions`}
            onRetry={() => void historyQuery.refetch()}
            retrying={historyQuery.isFetching}
          />
        ) : (
          <ErrorBlock
            error={historyQuery.error}
            title="Không tải được lịch sử đăng ký"
            onRetry={() => void historyQuery.refetch()}
            retrying={historyQuery.isFetching}
          />
        )
      ) : (historyQuery.data ?? []).length === 0 ? (
        <EmptyBlock>Chưa có lịch sử thay đổi.</EmptyBlock>
      ) : (
        <ul className="space-y-2">
          {(historyQuery.data ?? []).map((entry, index) => (
            <li key={entry.id ?? index} className="rounded-lg border border-[var(--sa-border)] bg-[var(--sa-panel-raised)] px-3 py-2 text-sm">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold">{historyStatusLabel(entry)}</span>
                {entry.status ? <StatusBadge status={entry.status} /> : null}
                {entry.id !== undefined ? <span className={cn("font-mono text-xs", SA_MUTED)}>#{entry.id}</span> : null}
              </div>
              <dl className={cn("mt-1 grid gap-1 text-xs", SA_MUTED)}>
                <div>Bắt đầu: {formatSubscriptionDate(entry.starts_at ?? null, "—")}</div>
                <div>Hết hạn: {formatSubscriptionDate(entry.ends_at ?? null, "Không thời hạn")}</div>
                {entry.trial_ends_at ? <div>Kết thúc dùng thử: {formatSubscriptionDate(entry.trial_ends_at, "—")}</div> : null}
                {entry.cancelled_at ? <div>Hủy lúc: {formatSubscriptionDate(entry.cancelled_at, "—")}</div> : null}
              </dl>
            </li>
          ))}
        </ul>
      )}
    </Modal>
  );
}
