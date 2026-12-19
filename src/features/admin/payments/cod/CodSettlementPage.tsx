"use client";

import { PageHeader } from "@/components/admin/AdminUI";
import { useAdminAccess } from "@/components/admin/AdminAccessProvider";
import CodSettlementWorkspace from "./CodSettlementWorkspace";

export default function CodSettlementPage() {
  const { role, loading, tenantId } = useAdminAccess();
  const allowed = role === "owner" || role === "admin";

  if (loading) {
    return (
      <div className="space-y-5">
        <PageHeader
          title="Đối soát COD theo đợt"
          description="Đang tải quyền truy cập…"
        />
      </div>
    );
  }

  if (!allowed) {
    return (
      <div className="space-y-5">
        <PageHeader
          title="Đối soát COD theo đợt"
          description="Chỉ chủ cửa hàng hoặc quản trị viên được đối soát COD theo đợt."
        />
      </div>
    );
  }

  if (!tenantId) {
    return (
      <div className="space-y-5">
        <PageHeader
          title="Đối soát COD theo đợt"
          description="Chưa chọn cửa hàng."
        />
      </div>
    );
  }

  return <CodSettlementWorkspace key={tenantId} tenantId={tenantId} />;
}
