"use client";

import { useState } from "react";
import { RefreshCw } from "lucide-react";
import { PageHeader } from "@/components/admin/AdminUI";
import { useAdminAccess } from "@/components/admin/AdminAccessProvider";
import ReconciliationDetailDialog from "@/components/admin/PaymentReconciliationDetail";
import { useReconciliationList } from "./useReconciliationList";
import ReconciliationFilters from "./ReconciliationFilters";
import ReconciliationsTable from "./ReconciliationsTable";

export default function ReconciliationWorkspace({
  tenantId,
}: {
  tenantId: string;
}) {
  const { can, canWrite } = useAdminAccess();
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const list = useReconciliationList(tenantId);
  const canUpdate = can("orders.update_status");
  const canManageStaff = can("staff.manage");

  return (
    <div className="space-y-5">
      <PageHeader
        title="Đối soát thanh toán"
        description="Các giao dịch trùng, muộn, thiếu/thừa tiền hoặc sai tài khoản cần xử lý thủ công. Đối soát không tự đổi trạng thái đơn."
        actions={
          <button
            onClick={() => void list.query.refetch()}
            className="flex items-center gap-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-card)] px-4 py-2 text-sm font-semibold text-[var(--app-card-foreground)] shadow-sm transition-colors hover:bg-[var(--app-muted)]"
          >
            <RefreshCw
              className={`h-4 w-4 ${list.query.isFetching ? "animate-spin text-[var(--app-accent-foreground)]" : ""}`}
            />
            Làm mới
          </button>
        }
      />

      <ReconciliationFilters
        statusFilter={list.statusFilter}
        onStatusChange={list.changeStatusFilter}
        orderIdFilter={list.orderIdFilter}
        onOrderIdChange={list.changeOrderIdFilter}
        hasActiveFilters={list.hasActiveFilters}
        onResetFilters={list.resetFilters}
      />

      <ReconciliationsTable
        list={list}
        canUpdate={canUpdate}
        onSelect={setSelectedId}
      />

      {selectedId !== null ? (
        <ReconciliationDetailDialog
          key={`${tenantId}-${selectedId}`}
          reconciliationId={selectedId}
          tenantId={tenantId}
          canUpdate={canUpdate}
          canWrite={canWrite}
          canManageStaff={canManageStaff}
          onClose={() => setSelectedId(null)}
          onUpdated={() => void list.query.refetch()}
        />
      ) : null}
    </div>
  );
}
