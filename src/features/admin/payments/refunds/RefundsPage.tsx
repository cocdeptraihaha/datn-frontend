"use client";

import { PageHeader } from "@/components/admin/AdminUI";
import { useAdminAccess } from "@/components/admin/AdminAccessProvider";
import RefundWorkspace from "./RefundWorkspace";

export default function RefundsPage() {
  const { can, loading: accessLoading, tenantId, role } = useAdminAccess();
  const canView = can("orders.view");

  if (!accessLoading && !canView) {
    return (
      <div className="space-y-5">
        <PageHeader
          title="Hoàn tiền"
          description="Bạn không có quyền xem yêu cầu hoàn tiền."
        />
      </div>
    );
  }

  if (!tenantId) {
    return (
      <div className="space-y-5">
        <PageHeader title="Hoàn tiền" description="Chưa chọn cửa hàng." />
      </div>
    );
  }

  return (
    <RefundWorkspace
      key={tenantId}
      tenantId={tenantId}
      isOwner={role === "owner"}
    />
  );
}
