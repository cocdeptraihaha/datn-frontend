"use client";

import { PageHeader } from "@/components/admin/AdminUI";
import { useAdminAccess } from "@/components/admin/AdminAccessProvider";
import PaymentReportWorkspace from "./PaymentReportWorkspace";

export default function PaymentReportPage() {
  const { role, loading, tenantId } = useAdminAccess();
  const isOwnerOrAdmin = role === "owner" || role === "admin";

  if (!loading && !isOwnerOrAdmin) {
    return (
      <div className="space-y-5">
        <PageHeader
          title="Báo cáo thanh toán"
          description="Chỉ chủ cửa hàng và quản trị viên có quyền xem báo cáo thanh toán."
        />
      </div>
    );
  }

  if (!tenantId) {
    return (
      <div className="space-y-5">
        <PageHeader
          title="Báo cáo thanh toán"
          description="Chưa chọn cửa hàng."
        />
      </div>
    );
  }

  return <PaymentReportWorkspace key={tenantId} tenantId={tenantId} />;
}
