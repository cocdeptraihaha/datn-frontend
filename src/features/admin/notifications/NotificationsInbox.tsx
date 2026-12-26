"use client";

import OrderNumberLink from "@/components/admin/OrderNumberLink";
import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { TablePagination } from "@/components/admin/TablePagination";
import { adminPageInfo } from "@/lib/query-results";
import {
  orderNotificationTime,
  useOrderNotifications,
  isNotificationUnread,
} from "@/lib/orderNotifications";
import NotificationDetail from "./NotificationDetail";
import { ACTION, FOCUS } from "./notification-ui";

export default function NotificationsInbox({
  tenantId,
}: {
  tenantId: string;
}) {
  const [page, setPage] = useState(1);
  const params = useSearchParams();
  const rawOrderId = params.get("orderId");
  const orderId =
    rawOrderId &&
    /^[1-9]\d*$/.test(rawOrderId) &&
    Number.isSafeInteger(Number(rawOrderId))
      ? Number(rawOrderId)
      : null;
  const list = useOrderNotifications(tenantId, page, 15);
  const rows = list.data?.data ?? [];
  const info = adminPageInfo(list.data);

  return (
    <div
      className={
        orderId === null ? "space-y-4" : "grid min-w-0 gap-4 lg:grid-cols-2"
      }
    >
      <section
        className="admin-card min-w-0 overflow-hidden"
        aria-label="Danh sách thông báo"
      >
        {list.isPending ? (
          <p role="status" className="p-4 text-sm text-[var(--app-muted-foreground)]">
            Đang tải thông báo…
          </p>
        ) : null}
        {list.isError ? (
          <div role="alert" className="p-4 text-sm text-[var(--app-card-foreground)]">
            <p>Không tải được thông báo.</p>
            <button
              type="button"
              onClick={() => void list.refetch()}
              className={ACTION}
            >
              Thử lại
            </button>
          </div>
        ) : list.isSuccess && rows.length === 0 ? (
          <p className="p-4 text-sm text-[var(--app-muted-foreground)]">
            Chưa có thông báo.
          </p>
        ) : (
          <ul className="divide-y divide-[var(--app-border)]">
            {rows.map((notice) => {
              const unread = isNotificationUnread(notice);
              const current = notice.id === orderId;
              return (
                <li key={notice.id} className={`flex min-h-14 min-w-0 items-start gap-3 px-4 py-3 ${current ? "bg-[var(--app-accent)]" : "hover:bg-[var(--app-muted)]"}`}>
                  <span
                    aria-hidden="true"
                    className={`mt-2 h-2 w-2 shrink-0 rounded-full ${unread ? "bg-[var(--app-primary)]" : "bg-[var(--app-border)]"}`}
                  />
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="break-words text-sm font-semibold text-[var(--app-card-foreground)]">
                      <span className="sr-only">{unread ? "Chưa đọc" : "Đã đọc"}. </span>
                      Đơn hàng <OrderNumberLink orderId={notice.id} orderNumber={notice.order_number} tenantId={tenantId} /> đã được đặt
                    </div>
                    <Link
                      href={`/admin/notifications?orderId=${notice.id}`}
                      aria-current={current ? "true" : undefined}
                      className={`block min-w-0 rounded-sm ${FOCUS}`}
                      aria-label={`Xem thông báo của đơn ${notice.order_number}`}
                    >
                      <span className="block break-words text-sm text-[var(--app-card-foreground)]">
                        {notice.customer_name || "Khách mua hàng"}
                      </span>
                      <time
                        dateTime={notice.created_at ?? undefined}
                        className="block text-xs text-[var(--app-muted-foreground)]"
                      >
                        {orderNotificationTime(notice.created_at)}
                      </time>
                      <span className="mt-1 block text-xs font-semibold text-[var(--app-primary)] underline underline-offset-2">Xem thông báo</span>
                    </Link>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        {!list.isError && info ? (
          <TablePagination
            page={info.page}
            lastPage={info.lastPage}
            perPage={info.perPage}
            total={info.total}
            itemLabel="thông báo"
            busy={list.isFetching}
            onPageChange={setPage}
          />
        ) : null}
      </section>
      {rawOrderId !== null && orderId === null ? (
        <p role="alert" className="admin-card p-4 text-sm">
          Mã thông báo không hợp lệ.
        </p>
      ) : null}
      {orderId !== null ? (
        <NotificationDetail key={orderId} tenantId={tenantId} orderId={orderId} />
      ) : null}
    </div>
  );
}
