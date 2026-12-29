"use client";

import { Suspense } from "react";
import { useAdminAccess } from "@/components/admin/AdminAccessProvider";
import AdminOrdersContent from "@/features/admin/orders/AdminOrdersContent";

export default function AdminOrdersPage() {
  return (
    <Suspense
      fallback={
        <p
          role="status"
          className="text-sm text-[var(--app-muted-foreground)]"
        >
          Đang tải đơn hàng…
        </p>
      }
    >
      <OrderTenantScope />
    </Suspense>
  );
}

function OrderTenantScope() {
  const { tenantId, can, loading, switchingStoreId } = useAdminAccess();
  if (switchingStoreId) return <p role="status">Đang chuyển cửa hàng.</p>;
  return (
    <AdminOrdersContent
      key={tenantId}
      tenantId={tenantId}
      canView={can("orders.view")}
      accessLoading={loading}
    />
  );
}
