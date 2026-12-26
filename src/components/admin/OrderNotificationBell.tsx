"use client";

import { useMerchantRealtime } from "@/lib/useMerchantRealtime";
import Link from "next/link";
import { Fragment } from "react";
import { adminOrderHref } from "@/components/admin/OrderNumberLink";
import { Bell } from "lucide-react";
import { useAdminAccess } from "@/components/admin/AdminAccessProvider";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
} from "@/components/ui/dropdown-menu";
import { useOrderNotifications, orderNotificationTime, isNotificationUnread } from "@/lib/orderNotifications";

import useAnnouncements from "@/features/admin/announcements/useAnnouncements";
import { Megaphone, ShoppingBag } from "lucide-react";

export function OrderNotificationBell() {
  const { tenantId, can, loading, switchingStoreId } = useAdminAccess();
  const allowed = Boolean(tenantId) && !loading && !switchingStoreId && can("orders.view");
  const ordersQuery = useOrderNotifications(allowed ? tenantId : null, 1, 5, true);
  useMerchantRealtime(tenantId, allowed);
  const platform = useAnnouncements(true);

  if (!tenantId) {
    return null;
  }

  const announcements = platform.isError ? [] : (platform.announcements ?? []);
  const orders = allowed && !ordersQuery.isError ? (ordersQuery.data?.data ?? []) : [];

  const rawOrderUnread = allowed && !ordersQuery.isError ? ordersQuery.data?.meta?.unread_count : 0;
  const orderUnread =
    typeof rawOrderUnread === "number" && Number.isFinite(rawOrderUnread)
      ? Math.max(0, Math.trunc(rawOrderUnread))
      : 0;
  const platformUnread = platform.isError
    ? 0
    : announcements.filter((announcement) => !platform.isRead(announcement.id)).length;
  const unread = orderUnread + platformUnread;

  const isLoading = (allowed && ordersQuery.isPending) || platform.isPending;
  const isError = (allowed && ordersQuery.isError) || platform.isError;

  const orderRows = orders.map((order) => {
    const rawTimestamp = order.created_at;
    const timestamp = rawTimestamp ? Date.parse(rawTimestamp) : Number.NaN;

    return {
      key: `order-${order.id}`,
      orderHref: adminOrderHref(order.id),
      href: `/admin/notifications?orderId=${encodeURIComponent(String(order.id))}`,
      title: order.order_number ? `Đơn hàng ${order.order_number}` : "Đơn hàng",
      subtitle: order.customer_name ?? "",
      time: orderNotificationTime(rawTimestamp),
      unread: isNotificationUnread(order),
      platformId: null,
      timestamp: Number.isFinite(timestamp) ? timestamp : 0,
    };
  });

  const platformRows = announcements.map((announcement) => {
    const rawTimestamp = announcement.delivered_at ?? announcement.published_at ?? null;
    const timestamp = rawTimestamp ? Date.parse(rawTimestamp) : Number.NaN;

    return {
      key: `announcement-${announcement.id}`,
      orderHref: null,
      href: `/admin/announcements#announcement-${encodeURIComponent(String(announcement.id))}`,
      title: announcement.title ?? "Thông báo",
      subtitle: "Thông báo hệ thống",
      time: orderNotificationTime(rawTimestamp),
      unread: !platform.isRead(announcement.id),
      platformId: announcement.id,
      timestamp: Number.isFinite(timestamp) ? timestamp : 0,
    };
  });

  const rows = [...orderRows, ...platformRows].sort((first, second) => second.timestamp - first.timestamp);

  const label = unread > 0 ? `Thông báo, ${unread} chưa đọc` : "Thông báo";

  return (
    <DropdownMenu
      onOpenChange={(open) => {
        if (open) void platform.refetch();
      }}
    >
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={label}
          className="relative inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-[var(--app-muted-foreground)] hover:bg-[var(--app-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]"
        >
          <Bell className="h-5 w-5" aria-hidden="true" />
          {unread > 0 ? (
            <span
              aria-hidden="true"
              className="absolute right-0.5 top-0.5 min-w-[1.125rem] rounded-full bg-[var(--app-primary)] px-1 text-center text-[10px] font-semibold leading-[1.125rem] text-[var(--app-primary-foreground)]"
            >
              {unread > 99 ? "99+" : unread}
            </span>
          ) : null}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        collisionPadding={8}
        sideOffset={8}
        className="w-[min(23rem,calc(100vw_-_1rem))] rounded-xl p-0"
      >
        <DropdownMenuLabel className="border-b border-[var(--app-border)] px-4 py-3 font-semibold">
          Thông báo
        </DropdownMenuLabel>
        <div className="max-h-80 overflow-y-auto">
          {isLoading ? (
            <p role="status" className="px-4 py-4 text-sm text-[var(--app-muted-foreground)]">
              Đang tải thông báo…
            </p>
          ) : null}
          {isError ? (
            <p role="alert" className="px-4 py-4 text-sm text-[var(--app-danger)]">
              Không tải được thông báo.
            </p>
          ) : null}
          {!isLoading && !isError && rows.length === 0 ? (
            <p className="px-4 py-4 text-sm text-[var(--app-muted-foreground)]">Chưa có thông báo.</p>
          ) : null}
          {rows.map((row) => (
            <Fragment key={row.key}>
            {row.orderHref && (
              <DropdownMenuItem asChild className="min-h-9 rounded-none px-4 py-2">
                <Link href={row.orderHref} prefetch={false} className="font-semibold text-[var(--app-primary)] underline underline-offset-2">
                  {row.title}
                </Link>
              </DropdownMenuItem>
            )}
            <DropdownMenuItem asChild className="min-h-12 rounded-none px-4 py-3">
              <Link
                href={row.href}
                aria-label={row.orderHref ? `Xem thông báo của ${row.title}` : undefined}
                onClick={() => {
                  if (row.platformId != null) platform.markRead(row.platformId);
                }}
                className="flex items-start gap-3"
              >
                <span className="mt-0.5 text-[var(--app-primary)]">
                  {row.platformId == null ? (
                    <ShoppingBag size={16} aria-hidden />
                  ) : (
                    <Megaphone size={16} aria-hidden />
                  )}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span className="truncate text-sm font-medium">{row.orderHref ? "Xem thông báo" : row.title}</span>
                    {row.unread ? <span className="sr-only">Chưa đọc</span> : null}
                    {row.unread ? (
                      <span
                        aria-hidden="true"
                        className="h-2 w-2 shrink-0 rounded-full bg-[var(--app-primary)]"
                      />
                    ) : null}
                  </span>
                  {row.subtitle ? (
                    <span className="block truncate text-xs text-[var(--app-muted-foreground)]">
                      {row.subtitle}
                    </span>
                  ) : null}
                  {row.time ? (
                    <span className="block text-xs text-[var(--app-muted-foreground)]">{row.time}</span>
                  ) : null}
                </span>
              </Link>
            </DropdownMenuItem>
            </Fragment>
          ))}
        </div>
        <div className="border-t p-2">
          {allowed ? (
            <DropdownMenuItem asChild className="min-h-12 rounded-none px-4 py-3">
              <Link href="/admin/notifications">Thông báo đơn hàng</Link>
            </DropdownMenuItem>
          ) : null}
          <DropdownMenuItem asChild className="min-h-12 rounded-none px-4 py-3">
            <Link href="/admin/announcements">Thông báo nền tảng</Link>
          </DropdownMenuItem>
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
