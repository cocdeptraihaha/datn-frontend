"use client";

import Link from "next/link";
import dynamic from "next/dynamic";
import { useQuery } from "@tanstack/react-query";
import { Loader2, ArrowRight } from "lucide-react";
import api from "@/lib/api";
import { queryKeys } from "@/lib/queries";

// recharts is heavy; keep it out of the dashboard's first-load bundle.
const DashboardCharts = dynamic(() => import("@/components/admin/DashboardCharts"), {
  ssr: false,
  loading: () => (
    <section className="grid grid-cols-1 lg:grid-cols-2 gap-12">
      <div className="h-72 w-full animate-pulse rounded-lg bg-slate-100" />
      <div className="h-72 w-full animate-pulse rounded-lg bg-slate-100" />
    </section>
  ),
});

interface KpiValue {
  value: number;
  change: number;
}

interface DashboardData {
  kpis: {
    total_revenue: KpiValue;
    total_orders: KpiValue;
    total_customers: KpiValue;
    low_stock_items: KpiValue;
  };
  revenue_trend: Array<{ date: string; revenue: number; orders: number }>;
  top_products: Array<{
    product_name: string;
    total_sold: number;
    revenue: number;
  }>;
}

const formatCurrency = (value: number) =>
  `${Number(value).toLocaleString("vi-VN")} đ`;

const formatChange = (change: number) =>
  `${change > 0 ? "+" : ""}${Number(change).toLocaleString("vi-VN")}% so với 30 ngày trước`;

export default function AdminDashboardPage() {
  // AdminStoreGate đã chặn trường hợp chưa có cửa hàng, nên chỉ cần tải dữ liệu tenant.
  const dashboardQuery = useQuery({
    queryKey: queryKeys.adminDashboard,
    queryFn: async () => (await api.get("/admin/dashboard")).data as DashboardData,
  });

  const data: DashboardData | null = dashboardQuery.data ?? null;
  const loading = dashboardQuery.isLoading;

  const kpis = data?.kpis;

  const statCards = [
    {
      title: "Tổng doanh thu",
      value: formatCurrency(kpis?.total_revenue.value ?? 0),
      subtext: kpis ? formatChange(kpis.total_revenue.change) : "",
      href: "/admin/orders",
    },
    {
      title: "Đơn hàng",
      value: kpis?.total_orders.value ?? 0,
      subtext: kpis ? formatChange(kpis.total_orders.change) : "",
      href: "/admin/orders",
    },
    {
      title: "Khách hàng",
      value: kpis?.total_customers.value ?? 0,
      subtext: kpis ? formatChange(kpis.total_customers.change) : "",
      href: "/admin/customers",
    },
    {
      title: "Sắp hết hàng",
      value: kpis?.low_stock_items.value ?? 0,
      subtext: "",
      href: "/admin/products?filter=low_stock",
    },
  ];

  const revenueChartData = (data?.revenue_trend ?? []).map((point) => ({
    name: `${point.date.slice(8, 10)}/${point.date.slice(5, 7)}`,
    total: Number(point.revenue),
  }));

  const topProductChartData = (data?.top_products ?? []).map((product) => ({
    name: product.product_name,
    sales: Number(product.total_sold),
  }));

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="h-6 w-6 text-slate-900 animate-spin" />
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto space-y-12">
      <header>
        <h1 className="text-3xl font-semibold tracking-tight text-slate-900">Tổng quan cửa hàng</h1>
        <p className="text-base text-slate-600 mt-2">
          Theo dõi trạng thái đơn hàng và hoạt động kinh doanh.
        </p>
      </header>

      <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8 border-y border-slate-200 py-8">
        {statCards.map((card) => (
          <div key={card.title} className="flex flex-col">
            <h2 className="text-base font-medium text-slate-600">{card.title}</h2>
            <div className="mt-2 text-3xl font-semibold tracking-tight text-slate-900">
              {card.value}
            </div>
            <div className="mt-4 flex items-center justify-between">
              <span className="text-sm text-slate-500">
                {card.subtext || ""}
              </span>
              <Link
                href={card.href}
                className="text-sm font-medium text-slate-900 hover:underline flex items-center gap-1"
              >
                Chi tiết <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        ))}
      </section>

      <DashboardCharts revenue={revenueChartData} topProducts={topProductChartData} />
    </div>
  );
}
