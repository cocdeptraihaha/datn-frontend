"use client";

import { useState, type ComponentProps } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import {
  AlertTriangle,
  ArrowRight,
  CalendarRange,
  Receipt,
  ShoppingBag,
  Truck,
  UserRound,
  Wallet,
} from "lucide-react";
import { PageHeader, StatCard } from "@/components/admin/AdminUI";
import { TopProductsCard } from "@/components/admin/TopProductsCard";
import DashboardRecentOrdersCard from "./DashboardRecentOrdersCard";
import DashboardReportFilters from "./DashboardReportFilters";
import DashboardSummarySections from "./DashboardSummarySections";
import { formatMoney } from "./dashboard-format";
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
      <section className="grid gap-5 xl:grid-cols-3">
        <div className="admin-card h-[400px] animate-pulse xl:col-span-2" />
        <div className="admin-card h-[400px] animate-pulse" />
      </section>
    ),
  },
);

const readDashboardError = (error: unknown): string => {
  if (typeof error === "object" && error !== null) {
    const candidate = error as {
      message?: unknown;
      response?: { data?: unknown };
    };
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
  const [draft, setDraft] = useState<DashboardDraft>(() => initialDashboardDraft());
  const [appliedFilters, setAppliedFilters] = useState<DashboardFilters | null>(null);
  const [filterError, setFilterError] = useState<string | null>(null);

  const {
    data,
    loading,
    isError,
    error,
    refetch,
    kpis,
    measures,
    range,
    orderValueChartData,
    ordersChartData,
    topProductChartData,
    hasIncompleteHistory,
  } = useDashboardData(appliedFilters);

  const handleApply = () => {
    const resolved = resolveDashboardDraft(draft);

    if (!resolved.filters) {
      setFilterError(resolved.error);
      return;
    }

    setFilterError(null);
    setAppliedFilters(resolved.filters);
  };

  if (loading) {
    return (
      <div
        className="space-y-5"
        role="status"
        aria-live="polite"
        aria-label="Đang tải báo cáo cửa hàng"
      >
        <span className="sr-only">Đang tải báo cáo cửa hàng...</span>
        <div className="h-16 w-full max-w-xl animate-pulse rounded-xl bg-[var(--app-border)]" />
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
          {[0, 1, 2, 3].map((key) => (
            <div key={key} className="admin-card h-[148px] animate-pulse" />
          ))}
        </div>
        <div className="grid gap-5 xl:grid-cols-3">
          <div className="admin-card h-[400px] animate-pulse xl:col-span-2" />
          <div className="admin-card h-[400px] animate-pulse" />
        </div>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="space-y-5">
        <PageHeader
          eyebrow="Bảng điều khiển"
          title="Tổng quan cửa hàng"
          description="Chọn kỳ báo cáo để xem doanh thu, đơn hàng, khách hàng mới và top sản phẩm."
        />

        <DashboardReportFilters
          draft={draft}
          error={filterError}
          onChange={setDraft}
          onApply={handleApply}
        />

        <div
          role="alert"
          className="rounded-xl border border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] px-4 py-3 text-sm text-[var(--app-danger)]"
        >
          <p className="font-semibold">Không tải được báo cáo cửa hàng.</p>
          <p className="mt-1">{readDashboardError(error)}</p>
          <button
            type="button"
            onClick={() => void refetch()}
            className="mt-2 rounded-lg border border-[var(--app-danger-border)] bg-[var(--app-card)] px-3 py-1.5 text-xs font-semibold text-[var(--app-danger)]"
          >
            Thử lại
          </button>
        </div>
      </div>
    );
  }

  const revenueSpark = (data?.revenue_trend ?? []).map((point) =>
    Number(point.revenue),
  );
  const orderSpark = (data?.revenue_trend ?? []).map((point) =>
    Number(point.orders),
  );
  const customerSpark = (data?.customer_trend ?? []).map((point) =>
    Number(point.total),
  );

  const { periodText, groupText } = dashboardPeriodDescription(
    appliedFilters,
    range?.label,
    range?.group_by,
  );

  const statCards: Array<ComponentProps<typeof StatCard>> = [
    {
      label: "Doanh thu",
      value: formatMoney(kpis?.total_revenue.value ?? 0),
      change: kpis?.total_revenue.change,
      icon: Wallet,
      href: "/admin/orders",
      spark: revenueSpark,
      sparkColor: "var(--app-primary)",
      iconClassName: "bg-[var(--app-accent)] text-[var(--app-accent-foreground)]",
      hint: `Tổng giá trị đơn chưa hủy theo ngày tạo (${periodText})`,
    },
    {
      label: "Tổng đơn hàng",
      value: Number(kpis?.total_orders.value ?? 0).toLocaleString("vi-VN"),
      change: kpis?.total_orders.change,
      icon: ShoppingBag,
      href: "/admin/orders",
      spark: orderSpark,
      sparkColor: "var(--app-info)",
      iconClassName: "bg-[var(--app-info-bg)] text-[var(--app-info)]",
      hint: `Tất cả đơn theo ngày tạo (${periodText})`,
    },
    {
      label: "Khách hàng mới",
      value: Number(kpis?.total_customers.value ?? 0).toLocaleString("vi-VN"),
      change: kpis?.total_customers.change,
      icon: UserRound,
      href: "/admin/customers",
      spark: customerSpark,
      sparkColor: "var(--app-info)",
      iconClassName: "bg-[var(--app-info-bg)] text-[var(--app-info)]",
      hint: `Khách tạo mới (${periodText})`,
    },
    {
      label: "Sắp hết hàng",
      value: Number(kpis?.low_stock_items.value ?? 0).toLocaleString("vi-VN"),
      icon: AlertTriangle,
      href: "/admin/inventory",
      hint: "Tồn khả dụng ≤ 10",
      iconClassName: "bg-[var(--app-warning-bg)] text-[var(--app-warning)]",
    },
  ];

  const secondaryCards: Array<ComponentProps<typeof StatCard>> = [
    {
      label: "Doanh thu hàng đã bàn giao",
      value: formatMoney(measures?.goods_revenue_dong ?? 0),
      icon: Wallet,
      href: "/admin/orders",
      hint: `Giá trị hàng (trừ giảm giá), tính khi đã giao (${periodText})`,
    },
    {
      label: "Tiền thực thu",
      value: formatMoney(measures?.real_receipt_dong ?? 0),
      icon: Receipt,
      href: "/admin/orders",
      iconClassName: "bg-[var(--app-info-bg)] text-[var(--app-info)]",
      hint: `COD đã đối soát + chuyển khoản đã xác nhận, không gồm sandbox (${periodText})`,
    },
    {
      label: "COD chờ shop nhận tiền",
      value: formatMoney(measures?.cod_pending_remittance_dong ?? 0),
      icon: Truck,
      href: "/admin/orders?financial_status=pending",
      iconClassName: "bg-[var(--app-warning-bg)] text-[var(--app-warning)]",
      hint: "Khách đã trả, shop chưa ghi nhận remittance",
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Bảng điều khiển"
        title="Tổng quan cửa hàng"
        description={`Doanh thu đơn chưa hủy, tổng đơn hàng, khách hàng mới và top sản phẩm trong kỳ ${periodText}, nhóm theo ${groupText}.`}
        actions={
          <>
            <span className="hidden items-center gap-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-card)] px-3 py-2 text-xs font-medium text-[var(--app-muted-foreground)] sm:inline-flex">
              <CalendarRange className="h-4 w-4 text-[var(--app-muted-foreground)]" />
              {periodText} · nhóm theo {groupText}
            </span>
            <Link
              href="/admin/orders"
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-card)] px-3 py-2 text-xs font-semibold text-[var(--app-card-foreground)] transition-colors hover:border-[color:color-mix(in_oklab,var(--app-accent-foreground)_25%,transparent)] hover:text-[var(--app-accent-foreground)]"
            >
              Quản lý đơn
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </>
        }
      />

      <DashboardReportFilters
        draft={draft}
        error={filterError}
        onChange={setDraft}
        onApply={handleApply}
      />

      <DashboardSummarySections
        statCards={statCards}
        secondaryCards={secondaryCards}
        measures={measures}
        hasIncompleteHistory={hasIncompleteHistory}
      />

      <DashboardCharts
        orderValue={orderValueChartData}
        orders={ordersChartData}
        statusCounts={data?.status_counts ?? {}}
        groupLabel={groupText}
        periodLabel={periodText}
      />

      <section className="grid gap-5 xl:grid-cols-3">
        <DashboardRecentOrdersCard
          recentOrders={data?.recent_orders ?? []}
        />

        <TopProductsCard
          topProducts={topProductChartData}
          description={`Bán chạy nhất trong kỳ (${periodText})`}
        />
      </section>
    </div>
  );
}
