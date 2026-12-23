"use client";

import { PageHeader } from "@/components/admin/AdminUI";
import { useAdminAccess } from "@/components/admin/AdminAccessProvider";
import AfterSalesReportWorkspace from "./AfterSalesReportWorkspace";

export default function AfterSalesReportPage() {
  const { tenantId, can, loading } = useAdminAccess();
  const canView = can("returns.view");

  if (!loading && !canView) {
    return (
      <div className="space-y-5">
        <PageHeader
          title="Báo cáo đổi trả / hoàn tiền"
          description="Bạn không có quyền xem báo cáo đổi trả / hoàn tiền."
        />
      </div>
    );
  }

  if (!tenantId) {
    return (
      <div className="space-y-5">
        <PageHeader
          title="Báo cáo đổi trả / hoàn tiền"
          description="Chưa chọn cửa hàng."
        />
      </div>
    );
  }

  return (
    <AfterSalesReportWorkspace key={tenantId} tenantId={tenantId} />
  );
}
