"use client";

import type { ComponentProps } from "react";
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
import DashboardSummarySections from "./DashboardSummarySections";
import { formatMoney } from "./dashboard-format";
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

export default function DashboardPageContent() {
  const {
    data,
    loading,
    kpis,
    measures,
    orderValueChartData,
    ordersChartData,
    topProductChartData,
    hasIncompleteHistory,
  } = useDashboardData();

  if (loading) {
    return (
      <div className="space-y-5">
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

  const revenueSpark = (data?.revenue_trend ?? []).map((point) =>
    Number(point.revenue),
  );
  const orderSpark = (data?.revenue_trend ?? []).map((point) =>
    Number(point.orders),
  );
  const customerSpark = (data?.customer_trend ?? []).map((point) =>
    Number(point.total),
  );

  // Money cards read authoritative measures, never `kpis.total_revenue` (that
  // legacy value sums order totals by creation date, not handed-over goods).
  const statCards: Array<ComponentProps<typeof StatCard>> = [
    {
      label: "Doanh thu hàng đã bàn giao",
      value: formatMoney(measures?.goods_revenue_dong ?? 0),
      icon: Wallet,
      href: "/admin/orders",
      spark: revenueSpark,
      sparkColor: "var(--app-primary)",
      iconClassName: "bg-[var(--app-accent)] text-[var(--app-accent-foreground)]",
      hint: "Giá trị hàng (trừ giảm giá), tính khi đã giao",
    },
    {
      label: "Tiền thực thu",
      value: formatMoney(measures?.real_receipt_dong ?? 0),
      icon: Receipt,
      href: "/admin/orders",
      iconClassName: "bg-[var(--app-info-bg)] text-[var(--app-info)]",
      hint: "COD đã đối soát + chuyển khoản đã xác nhận (không gồm sandbox)",
    },
    {
      label: "COD chờ shop nhận tiền",
      value: formatMoney(measures?.cod_pending_remittance_dong ?? 0),
      icon: Truck,
      href: "/admin/orders?financial_status=pending",
      iconClassName: "bg-[var(--app-warning-bg)] text-[var(--app-warning)]",
      hint: "Khách đã trả, shop chưa ghi nhận remittance",
    },
    {
      label: "Đơn đã chốt",
      value: Number(
        measures?.booked_orders ?? kpis?.total_orders.value ?? 0,
      ).toLocaleString("vi-VN"),
      icon: ShoppingBag,
      href: "/admin/orders?status=confirmed",
      spark: orderSpark,
      sparkColor: "var(--app-info)",
      iconClassName: "bg-[var(--app-info-bg)] text-[var(--app-info)]",
      hint: "Đơn xác nhận trong 30 ngày, chưa hủy",
    },
  ];

  const secondaryCards: Array<ComponentProps<typeof StatCard>> = [
    {
      label: "Khách hàng mới",
      value: Number(kpis?.total_customers.value ?? 0).toLocaleString("vi-VN"),
      change: kpis?.total_customers.change,
      icon: UserRound,
      href: "/admin/customers",
      spark: customerSpark,
      sparkColor: "var(--app-info)",
      iconClassName: "bg-[var(--app-info-bg)] text-[var(--app-info)]",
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

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Bảng điều khiển"
        title="Tổng quan cửa hàng"
        description="Doanh thu hàng đã bàn giao, tiền thực thu và COD chờ đối soát trong 30 ngày gần đây."
        actions={
          <>
            <span className="hidden items-center gap-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-card)] px-3 py-2 text-xs font-medium text-[var(--app-muted-foreground)] sm:inline-flex">
              <CalendarRange className="h-4 w-4 text-[var(--app-muted-foreground)]" />
              30 ngày gần đây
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
      />

      <section className="grid gap-5 xl:grid-cols-3">
        <DashboardRecentOrdersCard
          recentOrders={data?.recent_orders ?? []}
        />

        <TopProductsCard topProducts={topProductChartData} />
      </section>
    </div>
  );
}
