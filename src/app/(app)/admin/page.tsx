"use client";

import { type ComponentProps } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowRight,
  CalendarRange,
  ShoppingBag,
  UserRound,
  Wallet,
} from "lucide-react";
import { adminDashboardQueryOptions } from "@/lib/queries";
import {
  AdminCard,
  EmptyState,
  PageHeader,
  StatCard,
  StatusPill,
} from "@/components/admin/AdminUI";
import { TopProductsCard } from "@/components/admin/TopProductsCard";

const DashboardCharts = dynamic(() => import("@/components/admin/DashboardCharts"), {
  ssr: false,
  loading: () => (
    <section className="grid gap-5 xl:grid-cols-3">
      <div className="admin-card h-[400px] animate-pulse xl:col-span-2" />
      <div className="admin-card h-[400px] animate-pulse" />
    </section>
  ),
});

interface KpiValue {
  value: number;
  change: number;
}

interface RecentOrder {
  id: number;
  order_number: string;
  customer_name: string;
  payment_method: string;
  grand_total: string | number;
  status: string;
  created_at: string;
}

interface DashboardData {
  kpis: {
    total_revenue: KpiValue;
    total_orders: KpiValue;
    total_customers: KpiValue;
    low_stock_items: KpiValue;
  };
  revenue_trend: Array<{ date: string; revenue: number; orders: number }>;
  customer_trend: Array<{ date: string; total: number }>;
  status_counts: Record<string, number>;
  recent_orders: RecentOrder[];
  top_products: Array<{
    product_name: string;
    total_sold: number;
    revenue: number;
  }>;
}

const money = new Intl.NumberFormat("vi-VN", {
  style: "currency",
  currency: "VND",
  maximumFractionDigits: 0,
});

const formatMoney = (value: number | string) => money.format(Number(value ?? 0));

const formatDate = (value: string) =>
  new Date(value).toLocaleDateString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
  });

const trendName = (date: string) => `${date.slice(8, 10)}/${date.slice(5, 7)}`;

export default function AdminDashboardPage() {
  // AdminStoreGate đã chặn trường hợp chưa có cửa hàng, nên chỉ cần tải dữ liệu tenant.
  const dashboardQuery = useQuery<DashboardData>(adminDashboardQueryOptions);
  const data = dashboardQuery.data ?? null;
  const loading = dashboardQuery.isLoading;

  const kpis = data?.kpis;

  const revenueSpark = (data?.revenue_trend ?? []).map((point) => Number(point.revenue));
  const orderSpark = (data?.revenue_trend ?? []).map((point) => Number(point.orders));
  const customerSpark = (data?.customer_trend ?? []).map((point) => Number(point.total));

  const statCards: Array<ComponentProps<typeof StatCard>> = [
    {
      label: "Tổng doanh thu",
      value: formatMoney(kpis?.total_revenue.value ?? 0),
      change: kpis?.total_revenue.change,
      icon: Wallet,
      href: "/admin/orders",
      spark: revenueSpark,
      sparkColor: "#16a34a",
      iconClassName: "bg-emerald-50 text-emerald-600",
    },
    {
      label: "Đơn hàng",
      value: Number(kpis?.total_orders.value ?? 0).toLocaleString("vi-VN"),
      change: kpis?.total_orders.change,
      icon: ShoppingBag,
      href: "/admin/orders",
      spark: orderSpark,
      sparkColor: "#0ea5e9",
      iconClassName: "bg-sky-50 text-sky-600",
    },
    {
      label: "Khách hàng",
      value: Number(kpis?.total_customers.value ?? 0).toLocaleString("vi-VN"),
      change: kpis?.total_customers.change,
      icon: UserRound,
      href: "/admin/customers",
      spark: customerSpark,
      sparkColor: "#8b5cf6",
      iconClassName: "bg-violet-50 text-violet-600",
    },
    {
      label: "Sắp hết hàng",
      value: Number(kpis?.low_stock_items.value ?? 0).toLocaleString("vi-VN"),
      icon: AlertTriangle,
      href: "/admin/inventory",
      hint: "Tồn khả dụng ≤ 10",
      iconClassName: "bg-amber-50 text-amber-600",
    },
  ];

  const revenueChartData = (data?.revenue_trend ?? []).map((point) => ({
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

  if (loading) {
    return (
      <div className="space-y-5">
        <div className="h-16 w-full max-w-xl animate-pulse rounded-xl bg-slate-200/60" />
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

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Bảng điều khiển"
        title="Tổng quan cửa hàng"
        description="Theo dõi doanh thu, đơn hàng và hiệu quả bán hàng trong 30 ngày gần đây."
        actions={
          <>
            <span className="hidden items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600 sm:inline-flex">
              <CalendarRange className="h-4 w-4 text-slate-400" />
              30 ngày gần đây
            </span>
            <Link
              href="/admin/orders"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:border-emerald-200 hover:text-emerald-700"
            >
              Quản lý đơn
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </>
        }
      />

      <section className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {statCards.map((card) => (
          <StatCard key={card.label} {...card} />
        ))}
      </section>

      <DashboardCharts
        revenue={revenueChartData}
        orders={ordersChartData}
        statusCounts={data?.status_counts ?? {}}
      />

      <section className="grid gap-5 xl:grid-cols-3">
        <AdminCard className="xl:col-span-2">
          <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Đơn hàng gần đây</h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Những đơn mới nhất của cửa hàng
              </p>
            </div>
            <Link
              href="/admin/orders"
              className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 hover:text-emerald-700"
            >
              Xem tất cả
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {(data?.recent_orders ?? []).length === 0 ? (
            <EmptyState
              icon={ShoppingBag}
              title="Chưa có đơn hàng"
              description="Đơn hàng đầu tiên sẽ xuất hiện ở đây khi khách đặt mua."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="text-[11px] uppercase tracking-wide text-slate-400">
                  <tr className="border-b border-slate-100">
                    <th className="px-5 py-3 font-medium">Mã đơn</th>
                    <th className="px-5 py-3 font-medium">Khách hàng</th>
                    <th className="px-5 py-3 font-medium">Thanh toán</th>
                    <th className="px-5 py-3 font-medium">Trạng thái</th>
                    <th className="px-5 py-3 text-right font-medium">Tổng tiền</th>
                    <th className="px-5 py-3 text-right font-medium">Ngày</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(data?.recent_orders ?? []).map((order) => (
                    <tr key={order.id} className="transition-colors hover:bg-slate-50/70">
                      <td className="px-5 py-3 font-medium text-slate-900">
                        <Link
                          href={`/admin/orders/${order.id}`}
                          className="hover:text-emerald-700"
                        >
                          {order.order_number}
                        </Link>
                      </td>
                      <td className="px-5 py-3 text-slate-600">{order.customer_name}</td>
                      <td className="px-5 py-3">
                        <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-slate-600">
                          {order.payment_method}
                        </span>
                      </td>
                      <td className="px-5 py-3">
                        <StatusPill status={order.status} />
                      </td>
                      <td className="px-5 py-3 text-right font-semibold text-slate-900">
                        {formatMoney(order.grand_total)}
                      </td>
                      <td className="px-5 py-3 text-right text-xs text-slate-500">
                        {formatDate(order.created_at)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </AdminCard>

        <TopProductsCard topProducts={topProductChartData} />
      </section>
    </div>
  );
}
