"use client";

import { PageHeader } from "@/components/admin/AdminUI";
import { useAdminAccess } from "@/components/admin/AdminAccessProvider";
import PaymentNoticesCard from "@/components/admin/PaymentNoticesCard";
import BankHubConnection from "./BankHubConnection";
import PaymentsNavigation, { buildPaymentNavLinks } from "./PaymentsNavigation";

export default function PaymentsOverviewPage() {
  const { role, loading, tenantId, can, switchingStoreId } = useAdminAccess();
  const ready = !loading && !switchingStoreId && Boolean(tenantId);
  const canViewOrders = can("orders.view");
  const isOwnerOrAdmin = role === "owner" || role === "admin";

  const links = buildPaymentNavLinks({ isOwnerOrAdmin, canViewOrders });

  return (
    <div className="space-y-5">
      <PageHeader
        title="Thanh toán"
        description="Quản lý liên kết ngân hàng, đối soát, hoàn tiền, COD và báo cáo thanh toán theo quyền của bạn."
      />

      <PaymentsNavigation links={links} />

      {role === "owner" && ready && tenantId ? (
        <BankHubConnection key={tenantId} tenantId={tenantId} canViewOrders={canViewOrders} />
      ) : (
        <>
          <p className="text-sm text-[var(--app-muted-foreground)]">
            {!ready
              ? "Đang tải cửa hàng…"
              : "Chỉ chủ cửa hàng có quyền kết nối tài khoản ngân hàng."}
          </p>
          {ready && role !== "owner" && canViewOrders && tenantId && (
            <PaymentNoticesCard key={tenantId} tenantId={tenantId} enabled requirePersistedLink />
          )}
        </>
      )}
    </div>
  );
}
