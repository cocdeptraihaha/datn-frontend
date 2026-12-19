"use client";

import { PageHeader } from "@/components/admin/AdminUI";
import { useAdminAccess } from "@/components/admin/AdminAccessProvider";
import ReconciliationWorkspace from "./ReconciliationWorkspace";

export default function ReconciliationsPage() {
  const { can, loading: accessLoading, tenantId } = useAdminAccess();
  const canView = can("orders.view");

  if (!accessLoading && !canView) {
    return (
      <div className="space-y-5">
        <PageHeader
          title="Đối soát thanh toán"
          description="Bạn không có quyền xem đối soát thanh toán."
        />
      </div>
    );
  }

  if (!tenantId) {
    return (
      <div className="space-y-5">
        <PageHeader
          title="Đối soát thanh toán"
          description="Chưa chọn cửa hàng."
        />
      </div>
    );
  }

  return <ReconciliationWorkspace key={tenantId} tenantId={tenantId} />;
}
