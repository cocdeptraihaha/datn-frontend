"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import {
  Loader2,
  ArrowRight,
  TrendingUp,
  Package,
} from "lucide-react";
import api from "@/lib/api";
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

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
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<DashboardData | null>(null);

  const fetchDashboardData = useCallback(async () => {
    try {
      const res = await api.get("/admin/dashboard");
      setData(res.data);
    } catch (error) {
      console.error("Failed to load dashboard data", error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // AdminStoreGate đã chặn trường hợp chưa có cửa hàng,
    // nên ở đây chỉ cần tải dữ liệu của tenant.
    const load = async () => {
      await fetchDashboardData();
    };
    load();
  }, [fetchDashboardData]);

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

      <section className="grid grid-cols-1 lg:grid-cols-2 gap-12">
        <div className="space-y-6">
          <h3 className="text-xl font-medium text-slate-900">Doanh thu 30 ngày qua</h3>
          {revenueChartData.length === 0 ? (
            <div className="flex h-72 w-full flex-col items-center justify-center rounded-lg border border-dashed border-slate-200 text-slate-400">
              <TrendingUp className="h-8 w-8" />
              <p className="mt-2 text-sm">Không có dữ liệu</p>
            </div>
          ) : (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={revenueChartData}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                  <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 13, fill: '#64748b' }} dy={10} />
                  <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 13, fill: '#64748b' }} tickFormatter={(value) => `${value / 1000000}M`} dx={-10} />
                  <Tooltip cursor={{ fill: 'transparent' }} contentStyle={{ borderRadius: '0', border: '1px solid #e2e8f0', boxShadow: 'none' }} />
                  <Line type="monotone" dataKey="total" stroke="var(--tenant-primary, #0f172a)" strokeWidth={2} dot={{ r: 4, fill: "var(--tenant-primary, #0f172a)" }} activeDot={{ r: 6 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="space-y-6">
          <h3 className="text-xl font-medium text-slate-900">Top sản phẩm</h3>
          {topProductChartData.length === 0 ? (
            <div className="flex h-72 w-full flex-col items-center justify-center rounded-lg border border-dashed border-slate-200 text-slate-400">
              <Package className="h-8 w-8" />
              <p className="mt-2 text-sm">Không có dữ liệu</p>
            </div>
          ) : (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={topProductChartData} layout="vertical" margin={{ top: 0, right: 0, bottom: 0, left: 40 }}>
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#e2e8f0" />
                  <XAxis type="number" axisLine={false} tickLine={false} tick={{ fontSize: 13, fill: '#64748b' }} />
                  <YAxis dataKey="name" type="category" axisLine={false} tickLine={false} tick={{ fontSize: 13, fill: '#64748b' }} width={120} />
                  <Tooltip cursor={{ fill: '#f8fafc' }} contentStyle={{ borderRadius: '0', border: '1px solid #e2e8f0', boxShadow: 'none' }} />
                  <Bar dataKey="sales" fill="var(--tenant-primary, #0f172a)" barSize={20} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
