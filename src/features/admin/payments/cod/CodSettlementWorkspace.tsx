"use client";

import { RefreshCw } from "lucide-react";
import { PageHeader } from "@/components/admin/AdminUI";
import { useEligibleCodOrders } from "./useEligibleCodOrders";
import { useCodSettlementHistory } from "./useCodSettlementHistory";
import { useCodSettlementForm } from "./useCodSettlementForm";
import CodSettlementFormSection from "./CodSettlementFormSection";
import CodSettlementHistorySection from "./CodSettlementHistorySection";

export default function CodSettlementWorkspace({
  tenantId,
}: {
  tenantId: string;
}) {
  const { eligible, eligibleLoading, eligibleError } =
    useEligibleCodOrders(tenantId);
  const history = useCodSettlementHistory(tenantId);
  const form = useCodSettlementForm({
    eligible,
    refetchHistory: history.query.refetch,
  });

  return (
    <div className="space-y-5">
      <PageHeader
        title="Đối soát COD theo đợt"
        description="Gom các đơn COD khách đã trả shipper nhưng shop chưa nhận tiền. Chỉ đợt khớp tuyệt đối mới ghi nhận shop đã nhận tiền cho từng đơn."
        actions={
          <button
            type="button"
            onClick={() => void history.query.refetch()}
            disabled={history.query.isFetching}
            className="flex min-h-10 items-center gap-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-card)] px-4 py-2 text-sm font-semibold text-[var(--app-card-foreground)] shadow-sm transition-colors hover:bg-[var(--app-muted)] disabled:opacity-50"
          >
            <RefreshCw
              className={`h-4 w-4 ${history.query.isFetching ? "animate-spin text-[var(--app-accent-foreground)]" : ""}`}
            />
            Làm mới
          </button>
        }
      />

      <CodSettlementFormSection
        eligible={eligible}
        eligibleLoading={eligibleLoading}
        eligibleError={eligibleError}
        form={form}
      />

      <CodSettlementHistorySection history={history} />
    </div>
  );
}
