"use client";

import Link from "next/link";
import { Bell } from "lucide-react";
import { useAdminAccess } from "@/components/admin/AdminAccessProvider";
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel } from "@/components/ui/dropdown-menu";
import { useOrderNotifications, orderNotificationTime, isNotificationUnread } from "@/lib/orderNotifications";

export function OrderNotificationBell() {
  const { can, tenantId } = useAdminAccess();
  const allowed = can("orders.view");
  const { data, isLoading, isError } = useOrderNotifications(allowed ? tenantId : null, 1, 5, true);
  if (!allowed || !tenantId) return null;

  const rows = isError ? [] : data?.data ?? [];
  const unread = isError ? 0 : Number(data?.meta?.unread_count ?? 0);
  const label = unread > 0 ? `Thông báo, ${unread} chưa đọc` : "Thông báo";

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button type="button" aria-label={label} className="relative inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-[var(--app-muted-foreground)] hover:bg-[var(--app-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]">
          <Bell className="h-5 w-5" aria-hidden="true" />
          {unread > 0 ? (
            <span aria-hidden="true" className="absolute right-0.5 top-0.5 min-w-[1.125rem] rounded-full bg-[var(--app-primary)] px-1 text-center text-[10px] font-semibold leading-[1.125rem] text-[var(--app-primary-foreground)]">
              {unread > 99 ? "99+" : unread}
            </span>
          ) : null}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" collisionPadding={8} sideOffset={8} className="w-[min(23rem,calc(100vw_-_1rem))] rounded-xl p-0">
        <DropdownMenuLabel className="border-b border-[var(--app-border)] px-4 py-3 font-semibold">Thông báo</DropdownMenuLabel>
        <div className="max-h-80 overflow-y-auto">
          {isLoading ? <p role="status" className="px-4 py-4 text-sm text-[var(--app-muted-foreground)]">Đang tải thông báo…</p> : null}
          {isError ? <p role="alert" className="px-4 py-4 text-sm text-[var(--app-danger)]">Không tải được thông báo.</p> : null}
          {!isLoading && !isError && rows.length === 0 ? <p className="px-4 py-4 text-sm text-[var(--app-muted-foreground)]">Chưa có thông báo.</p> : null}
          {rows.map((notice) => {
            const unreadNotice = isNotificationUnread(notice);
            return (
              <DropdownMenuItem asChild key={notice.id}>
                <Link href={`/admin/notifications?orderId=${notice.id}`} className="min-h-12 cursor-pointer items-start gap-3 rounded-none px-4 py-3">
                  <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${unreadNotice ? "bg-[var(--app-primary)]" : "bg-[var(--app-border)]"}`} aria-hidden="true" />
                  <span className="min-w-0 space-y-1">
                    <span className="sr-only">{unreadNotice ? "Chưa đọc" : "Đã đọc"}. </span>
                    <span className="block break-words text-sm font-semibold">Đơn hàng {notice.order_number} đã được đặt</span>
                    <span className="block break-words text-sm text-[var(--app-muted-foreground)]">{notice.customer_name || "Khách mua hàng"}</span>
                    <time dateTime={notice.created_at ?? undefined} className="block text-xs text-[var(--app-muted-foreground)]">
                      {orderNotificationTime(notice.created_at)}
                    </time>
                  </span>
                </Link>
              </DropdownMenuItem>
            );
          })}
        </div>
        <DropdownMenuItem asChild>
          <Link href="/admin/notifications" className="min-h-11 cursor-pointer justify-center rounded-none border-t border-[var(--app-border)] text-sm font-semibold text-[var(--app-primary)]">
            Xem tất cả thông báo
          </Link>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
