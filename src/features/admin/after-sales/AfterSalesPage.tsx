"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { PageHeader } from "@/components/admin/AdminUI";
import { useAdminAccess } from "@/components/admin/AdminAccessProvider";
import AfterSalesWorkspace from "./AfterSalesWorkspace";

function AfterSalesWithSearch({
  tenantId,
  canProcess,
  canRestock,
  isOwner,
}: {
  tenantId: string;
  canProcess: boolean;
  canRestock: boolean;
  isOwner: boolean;
}) {
  const searchParams = useSearchParams();
  const initialSearch = searchParams.get("search") ?? "";
  const initialOrderId = searchParams.get("order_id") ?? "";
  return (
    <AfterSalesWorkspace
      key={`${tenantId}:${initialSearch}:${initialOrderId}`}
      tenantId={tenantId}
      canProcess={canProcess}
      canRestock={canRestock}
      isOwner={isOwner}
      initialSearch={initialSearch}
      initialOrderId={initialOrderId}
    />
  );
}

export default function AfterSalesPage() {
  const { tenantId, can, loading, role, switchingStoreId } = useAdminAccess();
  const canView = can("returns.view");
  const canProcess = can("returns.process");
  const canRestock = can("returns.restock");
  const isOwner = role === "owner";

  if (loading || switchingStoreId) return <p role="status">Đang tải quyền truy cập.</p>;

  if (!canView) {
    return (
      <div className="space-y-5">
        <PageHeader
          title="Đổi trả / Hoàn tiền"
          description="Bạn không có quyền xem yêu cầu đổi trả / hoàn tiền."
        />
      </div>
    );
  }

  if (!tenantId) {
    return (
      <div className="space-y-5">
        <PageHeader title="Đổi trả / Hoàn tiền" description="Chưa chọn cửa hàng." />
      </div>
    );
  }

  return (
    <Suspense
      fallback={
        <p role="status" className="text-sm text-[var(--app-muted-foreground)]">
          Đang tải yêu cầu đổi trả / hoàn tiền…
        </p>
      }
    >
      <AfterSalesWithSearch
        tenantId={tenantId}
        canProcess={canProcess}
        canRestock={canRestock}
        isOwner={isOwner}
      />
    </Suspense>
  );
}
