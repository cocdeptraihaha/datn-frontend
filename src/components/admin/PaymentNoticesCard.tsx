"use client";

import { useState } from "react";
import OrderNumberLink from "@/components/admin/OrderNumberLink";
import { TablePagination } from "@/components/admin/TablePagination";
import { useQuery } from "@tanstack/react-query";
import { Bell, RefreshCw } from "lucide-react";
import { SectionCard } from "@/components/admin/AdminUI";
import api from "@/lib/api";
import { unwrapData, unwrapList, unwrapMeta } from "@/lib/apiEnvelope";
import { adminPageInfo } from "@/lib/query-results";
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

const PER_PAGE = 15;

export function useAdminPaymentNotices(tenantId: string | null, enabled: boolean, page = 1) {
  return useQuery({
    queryKey: ["admin", "payment-notices", tenantId, page, PER_PAGE],
    staleTime: 0,
    refetchOnMount: "always",
    queryFn: async ({ signal }) => {
      const response = await api.get("/admin/payment-notices", {
        signal,
        params: { page, per_page: PER_PAGE },
        headers: tenantId ? { "X-Tenant-Id": tenantId } : undefined,
      });
      const listed = unwrapList<AdminPaymentNotice>(response.data);
      const nested = unwrapData<{ notices?: AdminPaymentNotice[] }>(response.data)?.notices;
      const meta = unwrapMeta(response.data);
      const pagination = adminPageInfo(response.data);
      const validatedPagination = pagination
        && Number.isSafeInteger(pagination.page) && pagination.page > 0
        && Number.isSafeInteger(pagination.lastPage) && pagination.lastPage > 0
        && Number.isSafeInteger(pagination.perPage) && pagination.perPage > 0
        && Number.isSafeInteger(pagination.total) && pagination.total >= 0
        ? pagination : null;
      return {
        notices: listed.length > 0 || !Array.isArray(nested) ? listed : nested,
        bankHubLinked: meta.bank_hub_linked === true,
        pagination: validatedPagination,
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
  // The owner mounts this only after live verification. Reset paging on
  // tenant switches, disabling/unlinking, and owner/staff policy changes.
  if (!enabled || !tenantId) return null;
  return <PaymentNoticesContent key={`${tenantId}:${requirePersistedLink}`} tenantId={tenantId} requirePersistedLink={requirePersistedLink} />;
}

function PaymentNoticesContent({
  tenantId,
  requirePersistedLink,
}: {
  tenantId: string;
  requirePersistedLink: boolean;
}) {
  const [page, setPage] = useState(1);
  const query = useAdminPaymentNotices(tenantId, true, page);
  const notices = query.data?.notices ?? [];
  const pagination = query.data?.pagination;
  const verified = query.isFetchedAfterMount && query.isSuccess && !query.isFetching;

  // Correct an out-of-range page only from a settled, fresh response (e.g.
  // old notices have been removed). Also discard staff paging after unlink.
  if (verified && requirePersistedLink && !query.data?.bankHubLinked && page !== 1) {
    setPage(1);
    return null;
  }
  if (verified && pagination && page > pagination.lastPage) {
    setPage(pagination.lastPage);
    return null;
  }

  // Staff may view the notices only while this tenant's redacted, persisted
  // link flag is confirmed. Never display cached rows before revalidation.
  if (requirePersistedLink && (!verified || !query.data?.bankHubLinked)) {
    // A navigated page can fail before its link check; allow recovering
    // without exposing stale notices or account/hosted-link information.
    if (page > 1 && query.isError) {
      return <div role="alert" className="flex flex-wrap items-center gap-2 text-sm text-[var(--app-muted-foreground)]">
        Không thể kiểm tra trang thông báo.
        <button type="button" className="font-semibold underline" onClick={() => void query.refetch()}>Thử lại</button>
        <button type="button" className="font-semibold underline" onClick={() => setPage(1)}>Về trang đầu</button>
      </div>;
    }
    if (page > 1 && query.isFetching) {
      return <p role="status" className="text-sm text-[var(--app-muted-foreground)]">Đang tải thông báo…</p>;
    }
    return null;
  }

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
      {query.isFetching ? (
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
      {verified && pagination && (
        <TablePagination
          page={page}
          lastPage={pagination.lastPage}
          total={pagination.total}
          perPage={pagination.perPage}
          itemLabel="thông báo"
          label="Phân trang thông báo chuyển khoản"
          busy={query.isFetching}
          onPageChange={(nextPage) => setPage(Math.min(pagination.lastPage, Math.max(1, nextPage)))}
        />
      )}
    </SectionCard>
  );
}
