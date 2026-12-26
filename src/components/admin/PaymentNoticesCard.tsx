"use client";

import OrderNumberLink from "@/components/admin/OrderNumberLink";
import { useQuery } from "@tanstack/react-query";
import { Bell, RefreshCw } from "lucide-react";
import { SectionCard } from "@/components/admin/AdminUI";
import api from "@/lib/api";
import { unwrapData, unwrapList } from "@/lib/apiEnvelope";
import { formatMoney } from "@/lib/format";

export type AdminPaymentNotice = {
  id: number | string;
  type?: string | null;
  payment_content?: string | null;
  order_id?: number | string | null;
  order_number?: string | null;
  amount_vnd?: number | null;
  amount_dong?: number | null;
  created_at?: string | null;
};

const noticeDateFormatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Ho_Chi_Minh",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hourCycle: "h23",
});

export function formatPaymentNoticeTime(value: string | null | undefined): string {
  if (!value || !/(Z|[+-]\d{2}:\d{2})$/i.test(value)) return "—";
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "—";
  const parts = Object.fromEntries(noticeDateFormatter.formatToParts(date).map(({ type, value }) => [type, value]));
  return `${parts.hour}:${parts.minute}:${parts.second} ${parts.day}/${parts.month}/${parts.year}`;
}

export function useAdminPaymentNotices(tenantId: string | null, enabled: boolean) {
  return useQuery({
    queryKey: ["admin", "payment-notices", tenantId],
    staleTime: 0,
    refetchOnMount: "always",
    queryFn: async ({ signal }) => {
      const response = await api.get("/admin/payment-notices", {
        signal,
        headers: tenantId ? { "X-Tenant-Id": tenantId } : undefined,
      });
      const listed = unwrapList<AdminPaymentNotice>(response.data);
      const nested = unwrapData<{ notices?: AdminPaymentNotice[] }>(response.data)?.notices;
      const envelope = response.data as { meta?: { bank_hub_linked?: boolean } } | null;
      return {
        notices: listed.length > 0 || !Array.isArray(nested) ? listed : nested,
        bankHubLinked: envelope?.meta?.bank_hub_linked === true,
      };
    },
    enabled: enabled && Boolean(tenantId),
    retry: false,
  });
}

export default function PaymentNoticesCard({
  tenantId,
  enabled,
  requirePersistedLink = false,
}: {
  tenantId: string | null;
  enabled: boolean;
  requirePersistedLink?: boolean;
}) {
  const query = useAdminPaymentNotices(tenantId, enabled);
  const notices = query.data?.notices ?? [];

  if (!enabled) return null;
  // Staff can read notices but not account/hosted-link data. The merchant
  // notices endpoint exposes only the tenant's last verified link flag.
  if (requirePersistedLink && (!query.isFetchedAfterMount || !query.isSuccess || query.isFetching || !query.data?.bankHubLinked)) return null;

  return (
    <SectionCard
      title="Thông báo thanh toán"
      description={requirePersistedLink ? "Theo trạng thái liên kết được xác minh gần nhất." : "Cập nhật khi thanh toán hoặc hoàn tiền được xác nhận."}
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
        <ul aria-label="Thông báo thanh toán" className="divide-y divide-[var(--app-border)]">
          {notices.map((notice) => {
            const amount = notice.amount_dong ?? notice.amount_vnd;
            const hasAmount = typeof amount === "number" && Number.isSafeInteger(amount) && amount >= 0;
            const memo = typeof notice.payment_content === "string" ? notice.payment_content.trim() : "";
            const time = formatPaymentNoticeTime(notice.created_at);
            return (
              <li
                key={notice.id}
                className="min-w-0 py-2.5 text-sm leading-relaxed text-[var(--app-card-foreground)] [overflow-wrap:anywhere]"
              >
                <OrderNumberLink orderId={notice.order_id} orderNumber={notice.order_number} tenantId={tenantId} className="font-mono" />
                <span aria-hidden="true"> - </span>
                <span className="whitespace-nowrap font-semibold tabular-nums">{hasAmount ? formatMoney(amount) : "—"}</span>
                <span aria-hidden="true"> - </span>
                <span title={memo ? undefined : "Chưa lưu nội dung thanh toán"}>{memo || "—"}</span>
                <span aria-hidden="true"> - </span>
                <time dateTime={time === "—" ? undefined : notice.created_at ?? undefined} className="whitespace-nowrap text-xs tabular-nums text-[var(--app-muted-foreground)]">{time}</time>
              </li>
            );
          })}
        </ul>
      )}
    </SectionCard>
  );
}
