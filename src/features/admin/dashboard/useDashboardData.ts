"use client";

import { useQuery } from "@tanstack/react-query";
import { adminDashboardQueryOptions } from "@/features/admin/queries";
import { useAdminAccess } from "@/components/admin/AdminAccessProvider";
import { trendName, type DashboardData } from "./dashboard-format";

export default function useDashboardData() {
  // AdminStoreGate đã chặn trường hợp chưa có cửa hàng, nên chỉ cần tải dữ liệu tenant.
  // Dashboard is tenant-keyed so switching shop never reuses another shop's measures.
  const { tenantId } = useAdminAccess();
  const dashboardQuery = useQuery<DashboardData>(
    adminDashboardQueryOptions(tenantId),
  );
  const data = dashboardQuery.data ?? null;
  const loading = dashboardQuery.isLoading;

  const kpis = data?.kpis;
  const measures = data?.measures;

  const orderValueChartData = (data?.revenue_trend ?? []).map((point) => ({
    name: trendName(point.date),
    total: Number(point.revenue),
  }));

  const ordersChartData = (data?.revenue_trend ?? []).map((point) => ({
    name: trendName(point.date),
    total: Number(point.orders),
  }));

  const topProductChartData = (data?.top_products ?? []).map((product) => ({
    name: product.product_name,
    sales: Number(product.total_sold),
  }));

  const hasIncompleteHistory =
    (measures?.legacy_unmeasured_orders ?? 0) > 0 ||
    (measures?.undated_delivered_orders ?? 0) > 0;

  return {
    data,
    loading,
    kpis,
    measures,
    orderValueChartData,
    ordersChartData,
    topProductChartData,
    hasIncompleteHistory,
  };
}
