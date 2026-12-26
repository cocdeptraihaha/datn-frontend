"use client";

import { Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { PageHeader } from "@/components/admin/AdminUI";
import { useAdminAccess } from "@/components/admin/AdminAccessProvider";
import { validRefundId } from "@/components/admin/RefundRecordLinks";
import RefundWorkspace from "./RefundWorkspace";

function ScopedRefundWorkspace({ tenantId, isOwner }: { tenantId: string; isOwner: boolean }) {
  const search = useSearchParams();
  const rawId = search.get("refund_id");
  const linkedTenant = search.get("tenant");
  const refundId = validRefundId(rawId);
  const invalid = rawId !== null && (refundId === null || search.getAll("refund_id").length !== 1);
  const wrongTenant = rawId !== null && linkedTenant !== null && linkedTenant !== tenantId;
  if (invalid || wrongTenant) {
    return <div className="space-y-5">
      <PageHeader title="Hoàn tiền" description={wrongTenant ? "Liên kết hoàn tiền thuộc cửa hàng khác." : "Mã hồ sơ hoàn tiền không hợp lệ."} />
      <Link href="/admin/payments/refunds" className="text-sm font-semibold text-[var(--app-primary)] underline">Xem danh sách hoàn tiền của cửa hàng hiện tại</Link>
    </div>;
  }
  return <RefundWorkspace key={`${tenantId}:${refundId ?? "all"}`} tenantId={tenantId} isOwner={isOwner} refundId={refundId} />;
}

export default function RefundsPage() {
  const { can, loading, tenantId, role, switchingStoreId } = useAdminAccess();
  if (loading || switchingStoreId) {
    return <p role="status" className="text-sm text-[var(--app-muted-foreground)]">Đang tải quyền truy cập.</p>;
  }
  if (!can("orders.view")) {
    return <div className="space-y-5"><PageHeader title="Hoàn tiền" description="Bạn không có quyền xem yêu cầu hoàn tiền." /></div>;
  }
  if (!tenantId) {
    return <div className="space-y-5"><PageHeader title="Hoàn tiền" description="Chưa chọn cửa hàng." /></div>;
  }
  return <Suspense fallback={<p role="status">Đang tải hồ sơ hoàn tiền.</p>}>
    <ScopedRefundWorkspace tenantId={tenantId} isOwner={role === "owner"} />
  </Suspense>;
}
