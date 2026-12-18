"use client";

import { useQuery } from "@tanstack/react-query";
import { Bell, RefreshCw } from "lucide-react";
import { SectionCard } from "@/components/admin/AdminUI";
import api from "@/lib/api";
import { unwrapData, unwrapList } from "@/lib/apiEnvelope";
import { formatDate, formatMoney } from "@/lib/format";

export type AdminPaymentNotice = {
  id: number | string;
  type?: string | null;
  title?: string | null;
  message?: string | null;
  body?: string | null;
  order_number?: string | null;
  amount_vnd?: number | null;
  amount_dong?: number | null;
  created_at?: string | null;
};

const NOTICE_TITLES: Record<string, string> = {
  paid: "Thanh toán thành công",
  refunded: "Đã hoàn tiền",
  payment_paid: "Thanh toán thành công",
  payment_succeeded: "Thanh toán thành công",
  payment_expired: "Hết hạn thanh toán",
  payment_failed: "Thanh toán không thành công",
  refund: "Đã hoàn tiền",
  refund_completed: "Đã hoàn tiền",
};

const noticeTitle = (notice: AdminPaymentNotice): string => {
  const title = notice.title?.trim();
  if (title) return title;
  if (notice.type && NOTICE_TITLES[notice.type]) return NOTICE_TITLES[notice.type];
  return "Thông báo thanh toán";
};

export function useAdminPaymentNotices(tenantId: string | null, enabled: boolean) {
  return useQuery({
    queryKey: ["admin", "payment-notices", tenantId],
    queryFn: async ({ signal }) => {
      const response = await api.get("/admin/payment-notices", {
        signal,
        headers: tenantId ? { "X-Tenant-Id": tenantId } : undefined,
      });
      const listed = unwrapList<AdminPaymentNotice>(response.data);
      if (listed.length > 0) return listed;
      const nested = unwrapData<{ notices?: AdminPaymentNotice[] }>(response.data)?.notices;
      return Array.isArray(nested) ? nested : listed;
    },
    enabled: enabled && Boolean(tenantId),
    retry: false,
  });
}

export default function PaymentNoticesCard({
  tenantId,
  enabled,
}: {
  tenantId: string | null;
  enabled: boolean;
}) {
  const query = useAdminPaymentNotices(tenantId, enabled);
  const notices = query.data ?? [];

  if (!enabled) return null;

  return (
    <SectionCard
      title="Thông báo thanh toán"
      description="Cập nhật khi thanh toán hoặc hoàn tiền được xác nhận."
      action={
        <button
          type="button"
          onClick={() => void query.refetch()}
          disabled={query.isFetching}
          className="rounded-lg border border-[var(--app-border)] px-3 py-1.5 text-xs font-semibold text-[var(--app-card-foreground)] hover:bg-[var(--app-muted)] disabled:opacity-50"
        >
          <span className="inline-flex items-center gap-1.5">
            <RefreshCw className={`h-3.5 w-3.5 ${query.isFetching ? "animate-spin" : ""}`} aria-hidden="true" />
            Làm mới
          </span>
        </button>
      }
    >
      {query.isLoading ? (
        <p role="status" className="text-sm text-[var(--app-muted-foreground)]">Đang tải thông báo…</p>
      ) : query.isError ? (
        <div role="alert" className="text-sm text-[var(--app-danger)]">
          <p className="font-semibold">Không tải được thông báo thanh toán.</p>
          <button
            type="button"
            onClick={() => void query.refetch()}
            className="mt-2 rounded-lg border border-[var(--app-danger-border)] bg-[var(--app-card)] px-3 py-1.5 text-xs font-semibold text-[var(--app-danger)] hover:bg-[var(--app-danger-bg)]"
          >
            Thử lại
          </button>
        </div>
      ) : notices.length === 0 ? (
        <div className="flex items-center gap-3 rounded-xl bg-[var(--app-muted)] px-4 py-5 text-sm text-[var(--app-muted-foreground)]">
          <Bell className="h-4 w-4 shrink-0" aria-hidden="true" />
          Chưa có thông báo thanh toán nào.
        </div>
      ) : (
        <ul className="space-y-3">
          {notices.map((notice) => {
            const amount = notice.amount_vnd ?? notice.amount_dong ?? null;
            const message = notice.message ?? notice.body ?? null;
            return (
              <li
                key={notice.id}
                className="rounded-xl border border-[var(--app-border)] bg-[var(--app-card)] p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <p className="text-sm font-semibold text-[var(--app-card-foreground)]">
                    {noticeTitle(notice)}
                  </p>
                  {notice.created_at ? (
                    <span className="text-xs text-[var(--app-muted-foreground)]">
                      {formatDate(notice.created_at)}
                    </span>
                  ) : null}
                </div>
                {message ? (
                  <p className="mt-1.5 text-sm text-[var(--app-muted-foreground)]">{message}</p>
                ) : null}
                <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--app-muted-foreground)]">
                  {notice.order_number ? (
                    <span>
                      Đơn <span className="font-mono font-medium text-[var(--app-card-foreground)]">{notice.order_number}</span>
                    </span>
                  ) : null}
                  {amount !== null ? (
                    <span className="font-semibold tabular-nums text-[var(--app-card-foreground)]">
                      {formatMoney(amount)}
                    </span>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </SectionCard>
  );
}
