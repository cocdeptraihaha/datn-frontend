"use client";

import { PageHeader } from "@/components/admin/AdminUI";
import { useAdminAccess } from "@/components/admin/AdminAccessProvider";
import PaymentNoticesCard from "@/components/admin/PaymentNoticesCard";
import BankHubConnection from "./BankHubConnection";
import PaymentsNavigation, { buildPaymentNavLinks } from "./PaymentsNavigation";

export default function PaymentsOverviewPage() {
  const { role, loading, tenantId, can } = useAdminAccess();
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

      {canViewOrders && tenantId ? (
        <PaymentNoticesCard tenantId={tenantId} enabled={canViewOrders} />
      ) : null}

      {role === "owner" && tenantId ? (
        <BankHubConnection key={tenantId} tenantId={tenantId} />
      ) : (
        <p className="text-sm text-[var(--app-muted-foreground)]">
          {loading
            ? "Đang tải cửa hàng…"
            : "Chỉ chủ cửa hàng có quyền kết nối tài khoản ngân hàng."}
        </p>
      )}
    </div>
  );
}
