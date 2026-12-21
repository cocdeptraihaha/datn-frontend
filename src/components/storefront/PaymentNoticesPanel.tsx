"use client";

import { useQuery } from "@tanstack/react-query";
import { isCancel } from "axios";
import { Bell, Loader2, RefreshCw } from "lucide-react";

import customerApi from "@/lib/customerApi";
import { unwrapData, unwrapList } from "@/lib/apiEnvelope";
import { formatDate, formatMoney } from "@/lib/format";

export type CustomerPaymentNotice = {
  id: number | string;
  type?: string | null;
  event?: string | null;
  title?: string | null;
  message?: string | null;
  body?: string | null;
  order_id?: number | string | null;
  order_number?: string | null;
  reference?: string | null;
  amount_vnd?: number | null;
  amount_dong?: number | null;
  created_at?: string | null;
  read_at?: string | null;
  is_read?: boolean | null;
};

const NOTICE_TITLES: Record<string, string> = {
  paid: "Thanh toán thành công",
  payment_paid: "Thanh toán thành công",
  payment_succeeded: "Thanh toán thành công",
  refunded: "Đã hoàn tiền",
  refund: "Đã hoàn tiền",
  refund_completed: "Đã hoàn tiền",
  payment_expired: "Hết hạn thanh toán",
  payment_failed: "Thanh toán không thành công",
};

function noticeTitle(notice: CustomerPaymentNotice): string {
  const title = notice.title?.trim();
  if (title) return title;
  const event = notice.event?.trim();
  if (event && NOTICE_TITLES[event]) return NOTICE_TITLES[event];
  const type = notice.type?.trim();
  if (type && NOTICE_TITLES[type]) return NOTICE_TITLES[type];
  return "Thông báo thanh toán";
}

function describeRequestError(error: unknown): string {
  if (typeof error === "object" && error !== null && "response" in error) {
    const response = (
      error as {
        response?: { status?: unknown; data?: { code?: unknown } };
      }
    ).response;
    const status =
      typeof response?.status === "number" ? `status ${response.status}` : null;
    const code =
      typeof response?.data?.code === "string" ? response.data.code : null;
    return [status, code].filter(Boolean).join(" ") || "request failed";
  }
  return error instanceof Error ? error.name : "unknown error";
}

export function PaymentNoticesPanel({
  tenantKey,
  customerId,
  accountId = null,
}: {
  tenantKey: string;
  customerId: number | string;
  accountId?: number | string | null;
}) {
  const noticesQuery = useQuery({
    queryKey: [
      "customer",
      tenantKey,
      String(customerId),
      String(accountId ?? "none"),
      "payment-notices",
    ],
    queryFn: async ({ signal }) => {
      try {
        const response = await customerApi.get("/customer/payment-notices", {
          signal,
        });
        const listed = unwrapList<CustomerPaymentNotice>(response.data);
        if (listed.length > 0) return listed;

        const nested = unwrapData<{ notices?: CustomerPaymentNotice[] }>(
          response.data,
        )?.notices;
        return Array.isArray(nested) ? nested : listed;
      } catch (error) {
        if (!isCancel(error)) {
          console.error(
            "customer payment notices load failed",
            describeRequestError(error),
          );
        }
        throw error;
      }
    },
    enabled: tenantKey !== "" && String(customerId) !== "",
    staleTime: 0,
    refetchOnWindowFocus: true,
  });

  const notices = noticesQuery.data ?? [];

  return (
    <section aria-labelledby="payment-notices-title" className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2
            id="payment-notices-title"
            className="text-xl font-semibold text-tenant-foreground"
          >
            Thông báo thanh toán
          </h2>
          <p className="mt-1 text-sm text-tenant-foreground/70">
            Các cập nhật khi thanh toán hoặc hoàn tiền được xác nhận.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void noticesQuery.refetch()}
          disabled={noticesQuery.isFetching}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-md border border-tenant-foreground/10 bg-tenant-surface px-3 py-1.5 text-sm font-medium text-tenant-foreground transition hover:bg-tenant-background focus:outline-none focus:ring-2 focus:ring-tenant-primary disabled:cursor-not-allowed disabled:opacity-60"
        >
          <RefreshCw
            aria-hidden="true"
            className={`h-4 w-4 ${noticesQuery.isFetching ? "animate-spin" : ""}`}
          />
          Làm mới
        </button>
      </div>

      {noticesQuery.isLoading ? (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center justify-center gap-2 rounded-lg border border-tenant-foreground/10 bg-tenant-surface py-10 text-sm text-tenant-foreground/70"
        >
          <Loader2 aria-hidden="true" className="h-5 w-5 animate-spin" />
          Đang tải thông báo thanh toán
        </div>
      ) : noticesQuery.isError ? (
        <div
          role="alert"
          className="rounded-lg border border-rose-200 bg-rose-50 px-6 py-10 text-center text-sm text-rose-700"
        >
          <p>Không thể tải thông báo thanh toán</p>
          <button
            type="button"
            onClick={() => void noticesQuery.refetch()}
            className="mt-3 min-h-11 rounded-md border border-rose-200 bg-rose-50 px-3 py-1.5 text-sm font-medium text-rose-700 hover:bg-rose-100 focus:outline-none focus:ring-2 focus:ring-rose-700"
          >
            Thử lại
          </button>
        </div>
      ) : notices.length === 0 ? (
        <div className="rounded-lg border border-dashed border-tenant-foreground/10 bg-tenant-surface px-6 py-16 text-center">
          <Bell
            aria-hidden="true"
            className="mx-auto mb-3 h-10 w-10 text-tenant-foreground/30"
          />
          <h3 className="font-semibold text-tenant-foreground">
            Chưa có thông báo thanh toán nào
          </h3>
        </div>
      ) : (
        <ul className="space-y-3">
          {notices.map((notice) => {
            const amount = notice.amount_dong ?? notice.amount_vnd ?? null;
            const message = notice.message ?? notice.body ?? null;
            const isUnread =
              notice.is_read !== undefined && notice.is_read !== null
                ? !notice.is_read
                : !notice.read_at;
            return (
              <li
                key={notice.id}
                className="rounded-lg border border-tenant-foreground/10 bg-tenant-surface p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <h3 className="font-semibold text-tenant-foreground">
                    {noticeTitle(notice)}
                  </h3>
                  {isUnread ? (
                    <span className="inline-flex items-center rounded-full border border-tenant-primary/30 bg-tenant-primary/10 px-2 py-0.5 text-xs font-medium text-tenant-foreground">
                      Mới
                    </span>
                  ) : null}
                </div>
                {message ? (
                  <p className="mt-2 text-sm leading-6 text-tenant-foreground/80">
                    {message}
                  </p>
                ) : null}
                <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-tenant-foreground/70">
                  {notice.order_number ? (
                    <span>
                      Mã đơn{" "}
                      <span className="font-mono font-medium text-tenant-foreground">
                        {notice.order_number}
                      </span>
                    </span>
                  ) : null}
                  {amount !== null ? (
                    <span className="font-medium tabular-nums text-tenant-foreground">
                      {formatMoney(amount)}
                    </span>
                  ) : null}
                  {notice.created_at ? (
                    <span>{formatDate(notice.created_at)}</span>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
