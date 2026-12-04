import { useQuery } from "@tanstack/react-query";
import api from "@/lib/api";
import type { ApiEnvelope } from "@/lib/apiEnvelope";

export interface OrderNotification {
  id: number;
  order_number: string;
  customer_name: string;
  grand_total: string;
  created_at: string | null;
  read_at: string | null;
  is_unread?: boolean;
}

export type NotificationReadState = Pick<OrderNotification, "is_unread" | "read_at">;

export function isNotificationUnread(notice?: NotificationReadState | null): boolean {
  if (!notice) return false;
  if (typeof notice.is_unread === "boolean") return notice.is_unread;
  return notice.read_at === null;
}

export const orderNotificationsKey = (tenantId: string | null) => ["admin", "order-notifications", tenantId] as const;

export function useOrderNotifications(tenantId: string | null, page: number, perPage: number, poll = false) {
  return useQuery({
    queryKey: [...orderNotificationsKey(tenantId), page, perPage],
    queryFn: async ({ signal }) => {
      const { data } = await api.get<ApiEnvelope<OrderNotification[]>>('/admin/order-notifications', {
        params: { page, per_page: perPage },
        headers: { "X-Tenant-Id": tenantId },
        signal,
      });
      return data;
    },
    enabled: Boolean(tenantId),
    refetchInterval: poll ? 20_000 : false,
  });
}

const vietnamTime = new Intl.DateTimeFormat("vi-VN", {
  timeZone: "Asia/Ho_Chi_Minh",
  dateStyle: "short",
  timeStyle: "short",
  hour12: false,
});

export function orderNotificationTime(value: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : vietnamTime.format(date);
}
