"use client";

import { Suspense } from "react";
import { Bell } from "lucide-react";
import { useAdminAccess } from "@/components/admin/AdminAccessProvider";
import NotificationsInbox from "@/features/admin/notifications/NotificationsInbox";

function NotificationsView() {
  const { tenantId, can, loading } = useAdminAccess();
  return (
    <section className="space-y-4" aria-labelledby="order-notifications-title">
      <h1
        id="order-notifications-title"
        className="flex items-center gap-2 text-2xl font-semibold text-[var(--app-card-foreground)]"
      >
        <Bell
          className="h-6 w-6 text-[var(--app-accent-foreground)]"
          aria-hidden="true"
        />{" "}
        Thông báo
      </h1>
      {loading ? (
        <p role="status" className="text-sm text-[var(--app-muted-foreground)]">
          Đang tải thông báo…
        </p>
      ) : tenantId && can("orders.view") ? (
        <NotificationsInbox key={tenantId} tenantId={tenantId} />
      ) : (
        <p role="alert" className="admin-card p-4 text-sm">
          Bạn không có quyền xem thông báo đơn hàng.
        </p>
      )}
    </section>
  );
}

export default function NotificationsPage() {
  return (
    <Suspense
      fallback={
        <p role="status" className="text-sm text-[var(--app-muted-foreground)]">
          Đang tải thông báo…
        </p>
      }
    >
      <NotificationsView />
    </Suspense>
  );
}
