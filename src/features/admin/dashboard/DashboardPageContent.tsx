"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { PageHeader } from "@/components/admin/AdminUI";
import { TopProductsCard } from "@/components/admin/TopProductsCard";
import { useAdminAccess } from "@/components/admin/AdminAccessProvider";
import { addDaysIso, vietnamTodayIso } from "@/lib/date-utils";
import DashboardRecentOrdersCard from "./DashboardRecentOrdersCard";
import DashboardReportFilters from "./DashboardReportFilters";
import {
  DashboardActionQueue,
  DashboardFinancialDetails,
  DashboardPeriodMetrics,
} from "./DashboardSummarySections";
import {
  dashboardPeriodDescription,
  initialDashboardDraft,
  resolveDashboardDraft,
  type DashboardDraft,
  type DashboardFilters,
} from "./dashboard-period";
import useDashboardData from "./useDashboardData";

const DashboardCharts = dynamic(
  () => import("@/components/admin/DashboardCharts"),
  {
    ssr: false,
    loading: () => (
      <section aria-label="Đang tải biểu đồ" className="grid gap-3 xl:grid-cols-3">
        <div className="admin-card h-80 animate-pulse xl:col-span-2" />
        <div className="admin-card h-80 animate-pulse" />
      </section>
    ),
  },
);

const readDashboardError = (error: unknown): string => {
  if (typeof error === "object" && error !== null) {
    const candidate = error as { response?: { data?: unknown } };
    const data = candidate.response?.data;

    if (typeof data === "object" && data !== null) {
      const payload = data as { errors?: unknown; message?: unknown };
      if (typeof payload.errors === "object" && payload.errors !== null) {
        for (const value of Object.values(payload.errors)) {
          if (Array.isArray(value)) {
            const first = value.find(
              (entry): entry is string => typeof entry === "string" && entry.trim().length > 0,
            );
            if (first) return first.trim();
          } else if (typeof value === "string" && value.trim().length > 0) {
            return value.trim();
          }
        }
      }
      if (typeof payload.message === "string" && payload.message.trim().length > 0) {
        return payload.message.trim();
      }
    }
  }

  return "Không tải được báo cáo cửa hàng. Vui lòng thử lại.";
};

export default function DashboardPageContent() {
  const { can } = useAdminAccess();
  const [draft, setDraft] = useState<DashboardDraft>(() => initialDashboardDraft());
  const [appliedFilters, setAppliedFilters] = useState<DashboardFilters | null>(null);
  const [filterError, setFilterError] = useState<string | null>(null);

  const {
    data, loading, isError, error, refetch, range, orderValueChartData,
    ordersChartData, topProductChartData, hasIncompleteHistory,
  } = useDashboardData(appliedFilters);

  const apply = (nextDraft: DashboardDraft) => {
    const resolved = resolveDashboardDraft(nextDraft);
    if (!resolved.filters) {
      setFilterError(resolved.error);
      return;
    }
    setFilterError(null);
    setAppliedFilters(resolved.filters);
  };

  const applyQuickPeriod = (days: number) => {
    const today = vietnamTodayIso();
    const nextDraft: DashboardDraft = {
      ...draft, mode: "custom", customFrom: addDaysIso(today, 1 - days), customTo: today, groupBy: "day",
    };
    setDraft(nextDraft);
    apply(nextDraft);
  };

  const { periodText, groupText } = dashboardPeriodDescription(appliedFilters, range?.label, range?.group_by);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Bảng điều khiển"
        title="Tổng quan cửa hàng"
        description="Theo dõi công việc cần xử lý, kết quả kinh doanh và hoạt động mới nhất."
      />

      {data && !isError && <DashboardActionQueue data={data} can={can} />}

      <section className="space-y-3" aria-labelledby="dashboard-performance-heading" aria-busy={loading}>
        <div className="flex flex-wrap items-baseline justify-between gap-1">
          <h2 id="dashboard-performance-heading" className="text-lg font-semibold text-[var(--app-card-foreground)]">Kết quả theo kỳ</h2>
          <p className="text-xs text-[var(--app-muted-foreground)]">Theo giờ Việt Nam (UTC+7)</p>
        </div>

        <DashboardReportFilters
          draft={draft}
          error={filterError}
          onChange={setDraft}
          onApply={() => apply(draft)}
          onQuickPeriod={applyQuickPeriod}
          activeRange={range}
        />

        {loading ? (
          <div className="grid grid-cols-2 gap-3 xl:grid-cols-4" role="status" aria-label="Đang tải báo cáo cửa hàng">
            {[0, 1, 2, 3].map((key) => <div key={key} className="admin-card h-32 animate-pulse" />)}
          </div>
        ) : isError ? (
          <div role="alert" className="rounded-xl border border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] px-4 py-3 text-sm text-[var(--app-danger)]">
            <p className="font-semibold">Không tải được báo cáo cửa hàng.</p>
            <p className="mt-1">{readDashboardError(error)}</p>
            <button type="button" onClick={() => void refetch()} className="mt-2 min-h-10 rounded-lg border border-[var(--app-danger-border)] bg-[var(--app-card)] px-3 text-xs font-semibold">Thử lại</button>
          </div>
        ) : data ? (
          <>
            <p className="text-xs leading-relaxed text-[var(--app-muted-foreground)]">
              <strong className="text-[var(--app-card-foreground)]">Kỳ đang xem: {periodText}.</strong>
              {range?.previous_label ? ` So sánh với ${range.previous_label}.` : ""}
              {" "}Nhóm theo {groupText}.
            </p>
            <DashboardPeriodMetrics data={data} />
            <DashboardCharts orderValue={orderValueChartData} orders={ordersChartData} statusCounts={data.status_counts} groupLabel={groupText} periodLabel={periodText} />
            <DashboardFinancialDetails measures={data.measures} incompleteHistory={hasIncompleteHistory} />
          </>
        ) : (
          <p className="text-sm text-[var(--app-muted-foreground)]">Chưa có dữ liệu báo cáo.</p>
        )}
      </section>

      {data && !isError && (
        <section className="space-y-3" aria-labelledby="dashboard-recent-heading">
          <h2 id="dashboard-recent-heading" className="text-lg font-semibold text-[var(--app-card-foreground)]">Hoạt động gần đây</h2>
          <div className="grid gap-3 xl:grid-cols-3">
            <DashboardRecentOrdersCard recentOrders={data.recent_orders} canViewOrders={can("orders.view")} />
            <TopProductsCard topProducts={topProductChartData} description={`Top 5 theo số lượng đặt, không gồm đơn hủy (${periodText})`} />
          </div>
        </section>
      )}
    </div>
  );
}
