"use client";

import OrderNumberLink from "@/components/admin/OrderNumberLink";
import { useEffect, useRef } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRight } from "lucide-react";
import api from "@/lib/api";
import { unwrapEntity } from "@/lib/apiEnvelope";
import { formatMoney } from "@/lib/format";
import {
  orderNotificationsKey,
  orderNotificationTime,
  isNotificationUnread,
  type OrderNotification,
} from "@/lib/orderNotifications";
import { ACTION } from "./notification-ui";

export default function NotificationDetail({
  tenantId,
  orderId,
}: {
  tenantId: string;
  orderId: number;
}) {
  const queryClient = useQueryClient();
  const marked = useRef(false);
  const detailKey = [
    "admin-order-notification-detail",
    tenantId,
    orderId,
  ] as const;
  const detail = useQuery({
    queryKey: detailKey,
    queryFn: async ({ signal }) => {
      const response = await api.get(`/admin/order-notifications/${orderId}`, {
        signal,
        headers: { "X-Tenant-Id": tenantId },
      });
      const notice = unwrapEntity<OrderNotification>(response.data);
      if (!notice) throw new Error("Missing order notification in response");
      return notice;
    },
    retry: false,
  });
  const selected = detail.data;

  const {
    mutate: markRead,
    isError: readFailed,
    isPending: markingRead,
  } = useMutation({
    mutationFn: () =>
      api.put(`/admin/order-notifications/${orderId}/read`, undefined, {
        headers: { "X-Tenant-Id": tenantId },
      }),
    onSuccess: () => {
      queryClient.setQueryData<OrderNotification>(detailKey, (notice) =>
        notice
          ? {
              ...notice,
              read_at: notice.read_at ?? new Date().toISOString(),
              is_unread: false,
            }
          : notice,
      );
      void queryClient.invalidateQueries({
        queryKey: orderNotificationsKey(tenantId),
      });
    },
  });

  useEffect(() => {
    if (!selected || detail.isError || marked.current) return;
    if (!isNotificationUnread(selected)) return;
    marked.current = true;
    markRead();
  }, [detail.isError, selected, markRead]);

  return (
    <section
      className="admin-card min-w-0 self-start p-4 sm:p-5"
      aria-label="Chi tiết thông báo"
    >
      {detail.isPending ? (
        <p role="status" className="text-sm text-[var(--app-muted-foreground)]">
          Đang tải chi tiết…
        </p>
      ) : null}
      {detail.isError ? (
        <div
          role="alert"
          className="space-y-2 text-sm text-[var(--app-card-foreground)]"
        >
          <p>Không tải được chi tiết thông báo.</p>
          <button
            type="button"
            onClick={() => void detail.refetch()}
            className={ACTION}
          >
            Thử lại
          </button>
        </div>
      ) : selected ? (
        <div className="space-y-3">
          <h2 className="break-words text-lg font-semibold text-[var(--app-card-foreground)]">
            Đơn hàng <OrderNumberLink orderId={selected.id} orderNumber={selected.order_number} tenantId={tenantId} /> đã được đặt
          </h2>
          <dl className="space-y-2 text-sm text-[var(--app-card-foreground)]">
            <div>
              <dt className="text-[var(--app-muted-foreground)]">Khách đặt</dt>
              <dd className="break-words font-medium">
                {selected.customer_name || "Khách mua hàng"}
              </dd>
            </div>
            <div>
              <dt className="text-[var(--app-muted-foreground)]">Đặt lúc</dt>
              <dd>
                <time dateTime={selected.created_at ?? undefined}>
                  {orderNotificationTime(selected.created_at)}
                </time>
              </dd>
            </div>
            <div>
              <dt className="text-[var(--app-muted-foreground)]">Tổng tiền</dt>
              <dd className="font-medium tabular-nums">
                {formatMoney(Number(selected.grand_total))}
              </dd>
            </div>
          </dl>
          {readFailed && isNotificationUnread(selected) ? (
            <div
              role="alert"
              className="text-sm text-[var(--app-card-foreground)]"
            >
              <p>Chưa lưu được trạng thái đã đọc.</p>
              <button
                type="button"
                disabled={markingRead}
                onClick={() => markRead()}
                className={ACTION}
              >
                Thử lại
              </button>
            </div>
          ) : null}
          <OrderNumberLink orderId={selected.id} tenantId={tenantId} className={ACTION}>
            Xem đơn hàng{" "}
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </OrderNumberLink>
        </div>
      ) : null}
    </section>
  );
}
