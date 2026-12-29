"use client";

import Link from "next/link";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAdminAccess } from "@/components/admin/AdminAccessProvider";
import { adminNavItems, canShowAdminNavItem } from "@/components/admin/adminNav";
import DashboardPageContent from "@/features/admin/dashboard/DashboardPageContent";

export default function AdminDashboardPage() {
  const router = useRouter();
  const { tenantId, role, stores, can, loading, accessReady, switchingStoreId, refresh } = useAdminAccess();
  const ready = accessReady && !loading && !switchingStoreId;
  const canViewDashboard = ready && can("dashboard.view");
  const destination = ready && !canViewDashboard
    ? adminNavItems.find((item) =>
        item.href !== "/admin" && !item.public && !!item.permission &&
        canShowAdminNavItem(item, {
          role,
          loading: false,
          ownsAnyStore: stores.some((store) => store.role === "owner"),
          can,
        }),
      )?.href
    : undefined;

  useEffect(() => {
    if (destination) router.replace(destination);
  }, [destination, router, tenantId]);

  if (loading || switchingStoreId || destination) {
    return <p role="status" className="py-12 text-center text-sm text-[var(--app-muted-foreground)]">Đang mở trang quản trị...</p>;
  }

  if (!ready) {
    return (
      <section className="admin-card p-6 text-center" role="alert">
        <h1 className="font-semibold">Không tải được quyền truy cập cửa hàng.</h1>
        <button type="button" className="mt-3 text-sm underline" onClick={() => void refresh()}>Thử lại</button>
      </section>
    );
  }

  if (canViewDashboard) return <DashboardPageContent key={tenantId} />;

  return (
    <section className="admin-card p-6 text-center">
      <h1 className="font-semibold">Bạn chưa được cấp quyền truy cập chức năng quản trị.</h1>
      <p className="mt-2 text-sm text-[var(--app-muted-foreground)]">Liên hệ chủ cửa hàng để được cấp quyền.</p>
      <Link className="mt-3 inline-block text-sm underline" href="/admin/announcements">Xem thông báo nền tảng</Link>
    </section>
  );
}
