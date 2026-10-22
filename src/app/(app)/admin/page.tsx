"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import {
  Loader2,
  ArrowRight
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

interface DashboardData {
  metrics: {
    total_orders: number;
    open_orders: number;
    total_revenue: number;
    total_products: number;
    total_categories: number;
    total_customers: number;
  };
  recent_orders: Array<any>;
}

const mockRevenueData = [
  { name: "T2", total: 1200000 },
  { name: "T3", total: 2100000 },
  { name: "T4", total: 1800000 },
  { name: "T5", total: 2400000 },
  { name: "T6", total: 3200000 },
  { name: "T7", total: 4500000 },
  { name: "CN", total: 3800000 },
];

const mockTopProducts = [
  { name: "Sản phẩm A", sales: 120 },
  { name: "Sản phẩm B", sales: 98 },
  { name: "Sản phẩm C", sales: 86 },
  { name: "Sản phẩm D", sales: 54 },
  { name: "Sản phẩm E", sales: 43 },
];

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
    fetchDashboardData();
  }, [fetchDashboardData]);

  const metrics = data?.metrics;

  const statCards = [
    {
      title: "Tổng doanh thu",
      value: metrics ? `${Number(metrics.total_revenue).toLocaleString("vi-VN")} đ` : "0 đ",
      href: "/admin/orders",
    },
    {
      title: "Đơn hàng",
      value: metrics?.total_orders ?? 0,
      subtext: `${metrics?.open_orders ?? 0} chờ xử lý`,
      href: "/admin/orders",
    },
    {
      title: "Khách hàng",
      value: metrics?.total_customers ?? 0,
      href: "/admin/customers",
    },
    {
      title: "Sắp hết hàng",
      value: "0",
      href: "/admin/products?filter=low_stock",
    },
  ];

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
          <h3 className="text-xl font-medium text-slate-900">Doanh thu 7 ngày qua</h3>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={mockRevenueData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 13, fill: '#64748b' }} dy={10} />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 13, fill: '#64748b' }} tickFormatter={(value) => `${value / 1000000}M`} dx={-10} />
                <Tooltip cursor={{ fill: 'transparent' }} contentStyle={{ borderRadius: '0', border: '1px solid #e2e8f0', boxShadow: 'none' }} />
                <Line type="monotone" dataKey="total" stroke="var(--tenant-primary, #0f172a)" strokeWidth={2} dot={{ r: 4, fill: "var(--tenant-primary, #0f172a)" }} activeDot={{ r: 6 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="space-y-6">
          <h3 className="text-xl font-medium text-slate-900">Top sản phẩm</h3>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={mockTopProducts} layout="vertical" margin={{ top: 0, right: 0, bottom: 0, left: 40 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#e2e8f0" />
                <XAxis type="number" axisLine={false} tickLine={false} tick={{ fontSize: 13, fill: '#64748b' }} />
                <YAxis dataKey="name" type="category" axisLine={false} tickLine={false} tick={{ fontSize: 13, fill: '#64748b' }} width={80} />
                <Tooltip cursor={{ fill: '#f8fafc' }} contentStyle={{ borderRadius: '0', border: '1px solid #e2e8f0', boxShadow: 'none' }} />
                <Bar dataKey="sales" fill="var(--tenant-primary, #0f172a)" barSize={20} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>
    </div>
  );
}
