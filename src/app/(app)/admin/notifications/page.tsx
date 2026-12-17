"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, Bell } from "lucide-react";
import { useAdminAccess } from "@/components/admin/AdminAccessProvider";
import { TablePagination } from "@/components/admin/TablePagination";
import api from "@/lib/api";
import { unwrapEntity } from "@/lib/apiEnvelope";
import { formatMoney } from "@/lib/format";
import { orderNotificationsKey, orderNotificationTime, useOrderNotifications, isNotificationUnread, type OrderNotification } from "@/lib/orderNotifications";
import { adminPageInfo } from "@/lib/queries";

const FOCUS = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--app-focus)]";
const ACTION = `inline-flex min-h-11 items-center gap-2 rounded-lg px-2 font-semibold text-[var(--app-accent-foreground)] ${FOCUS}`;

function NotificationDetail({ tenantId, orderId }: { tenantId: string; orderId: number }) {
  const queryClient = useQueryClient();
  const marked = useRef(false);
  const detailKey = ["admin-order-notification-detail", tenantId, orderId] as const;
  const detail = useQuery({
    queryKey: detailKey,
    queryFn: async ({ signal }) => {
      const response = await api.get(`/admin/order-notifications/${orderId}`, { signal, headers: { "X-Tenant-Id": tenantId } });
      const notice = unwrapEntity<OrderNotification>(response.data);
      if (!notice) throw new Error("Missing order notification in response");
      return notice;
    },
    retry: false,
  });
  const selected = detail.data;

  const { mutate: markRead, isError: readFailed, isPending: markingRead } = useMutation({
    mutationFn: () => api.put(`/admin/order-notifications/${orderId}/read`, undefined, { headers: { "X-Tenant-Id": tenantId } }),
    onSuccess: () => {
      queryClient.setQueryData<OrderNotification>(detailKey, (notice) => (
        notice ? { ...notice, read_at: notice.read_at ?? new Date().toISOString(), is_unread: false } : notice
      ));
      void queryClient.invalidateQueries({ queryKey: orderNotificationsKey(tenantId) });
    },
  });

  useEffect(() => {
    if (!selected || detail.isError || marked.current) return;
    if (!isNotificationUnread(selected)) return;
    marked.current = true;
    markRead();
  }, [detail.isError, selected, markRead]);

  return (
    <section className="admin-card min-w-0 self-start p-4 sm:p-5" aria-label="Chi tiết thông báo">
      {detail.isPending ? <p role="status" className="text-sm text-[var(--app-muted-foreground)]">Đang tải chi tiết…</p> : null}
      {detail.isError ? (
        <div role="alert" className="space-y-2 text-sm text-[var(--app-card-foreground)]">
          <p>Không tải được chi tiết thông báo.</p>
          <button type="button" onClick={() => void detail.refetch()} className={ACTION}>Thử lại</button>
        </div>
      ) : selected ? (
        <div className="space-y-3">
          <h2 className="break-words text-lg font-semibold text-[var(--app-card-foreground)]">Đơn hàng {selected.order_number} đã được đặt</h2>
          <dl className="space-y-2 text-sm text-[var(--app-card-foreground)]">
            <div><dt className="text-[var(--app-muted-foreground)]">Khách đặt</dt><dd className="break-words font-medium">{selected.customer_name || "Khách mua hàng"}</dd></div>
            <div><dt className="text-[var(--app-muted-foreground)]">Đặt lúc</dt><dd><time dateTime={selected.created_at ?? undefined}>{orderNotificationTime(selected.created_at)}</time></dd></div>
            <div><dt className="text-[var(--app-muted-foreground)]">Tổng tiền</dt><dd className="font-medium tabular-nums">{formatMoney(Number(selected.grand_total))}</dd></div>
          </dl>
          {readFailed && isNotificationUnread(selected) ? (
            <div role="alert" className="text-sm text-[var(--app-card-foreground)]">
              <p>Chưa lưu được trạng thái đã đọc.</p>
              <button type="button" disabled={markingRead} onClick={() => markRead()} className={ACTION}>Thử lại</button>
            </div>
          ) : null}
          <Link href={`/admin/orders?orderId=${selected.id}`} className={ACTION}>
            Xem đơn hàng <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      ) : null}
    </section>
  );
}

function NotificationsInbox({ tenantId }: { tenantId: string }) {
  const [page, setPage] = useState(1);
  const params = useSearchParams();
  const rawOrderId = params.get("orderId");
  const orderId = rawOrderId && /^[1-9]\d*$/.test(rawOrderId) && Number.isSafeInteger(Number(rawOrderId))
    ? Number(rawOrderId) : null;
  const list = useOrderNotifications(tenantId, page, 15);
  const rows = list.data?.data ?? [];
  const info = adminPageInfo(list.data);

  return (
    <div className={orderId === null ? "space-y-4" : "grid min-w-0 gap-4 lg:grid-cols-2"}>
      <section className="admin-card min-w-0 overflow-hidden" aria-label="Danh sách thông báo">
        {list.isPending ? <p role="status" className="p-4 text-sm text-[var(--app-muted-foreground)]">Đang tải thông báo…</p> : null}
        {list.isError ? (
          <div role="alert" className="p-4 text-sm text-[var(--app-card-foreground)]">
            <p>Không tải được thông báo.</p>
            <button type="button" onClick={() => void list.refetch()} className={ACTION}>Thử lại</button>
          </div>
        ) : list.isSuccess && rows.length === 0 ? (
          <p className="p-4 text-sm text-[var(--app-muted-foreground)]">Chưa có thông báo.</p>
        ) : (
          <ul className="divide-y divide-[var(--app-border)]">
            {rows.map((notice) => {
              const unread = isNotificationUnread(notice);
              const current = notice.id === orderId;
              return (
                <li key={notice.id}>
                  <Link href={`/admin/notifications?orderId=${notice.id}`} aria-current={current ? "true" : undefined}
                    className={`flex min-h-14 min-w-0 items-start gap-3 px-4 py-3 ${current ? "bg-[var(--app-accent)]" : "hover:bg-[var(--app-muted)]"} ${FOCUS}`}>
                    <span aria-hidden="true" className={`mt-2 h-2 w-2 shrink-0 rounded-full ${unread ? "bg-[var(--app-primary)]" : "bg-[var(--app-border)]"}`} />
                    <span className="min-w-0 space-y-1">
                      <span className="sr-only">{unread ? "Chưa đọc" : "Đã đọc"}. </span>
                      <span className="block break-words text-sm font-semibold text-[var(--app-card-foreground)]">Đơn hàng {notice.order_number} đã được đặt</span>
                      <span className="block break-words text-sm text-[var(--app-card-foreground)]">{notice.customer_name || "Khách mua hàng"}</span>
                      <time dateTime={notice.created_at ?? undefined} className="block text-xs text-[var(--app-muted-foreground)]">{orderNotificationTime(notice.created_at)}</time>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
        {!list.isError && info ? (
          <TablePagination page={info.page} lastPage={info.lastPage} perPage={info.perPage} total={info.total}
            itemLabel="thông báo" busy={list.isFetching} onPageChange={setPage} />
        ) : null}
      </section>
      {rawOrderId !== null && orderId === null ? <p role="alert" className="admin-card p-4 text-sm">Mã thông báo không hợp lệ.</p> : null}
      {orderId !== null ? <NotificationDetail key={orderId} tenantId={tenantId} orderId={orderId} /> : null}
    </div>
  );
}

function NotificationsView() {
  const { tenantId, can, loading } = useAdminAccess();
  return (
    <section className="space-y-4" aria-labelledby="order-notifications-title">
      <h1 id="order-notifications-title" className="flex items-center gap-2 text-2xl font-semibold text-[var(--app-card-foreground)]">
        <Bell className="h-6 w-6 text-[var(--app-accent-foreground)]" aria-hidden="true" /> Thông báo
      </h1>
      {loading ? <p role="status" className="text-sm text-[var(--app-muted-foreground)]">Đang tải thông báo…</p> :
        tenantId && can("orders.view") ? <NotificationsInbox key={tenantId} tenantId={tenantId} /> :
          <p role="alert" className="admin-card p-4 text-sm">Bạn không có quyền xem thông báo đơn hàng.</p>}
    </section>
  );
}

export default function NotificationsPage() {
  return (
    <Suspense fallback={<p role="status" className="text-sm text-[var(--app-muted-foreground)]">Đang tải thông báo…</p>}>
      <NotificationsView />
    </Suspense>
  );
}
