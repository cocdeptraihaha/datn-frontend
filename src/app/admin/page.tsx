"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import {
  Package,
  Users,
  ShoppingBag,
  DollarSign,
  ArrowUpRight,
  Loader2,
  AlertTriangle,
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
      title: "Tổng Doanh Thu",
      value: metrics ? `${Number(metrics.total_revenue).toLocaleString("vi-VN")} đ` : "0 đ",
      icon: DollarSign,
      href: "/admin/orders",
      color: "bg-emerald-500",
    },
    {
      title: "Đơn Hàng",
      value: metrics?.total_orders ?? 0,
      subtext: `${metrics?.open_orders ?? 0} đơn chờ xử lý`,
      icon: ShoppingBag,
      href: "/admin/orders",
      color: "bg-indigo-600",
    },
    {
      title: "Khách Hàng",
      value: metrics?.total_customers ?? 0,
      icon: Users,
      href: "/admin/customers",
      color: "bg-blue-500",
    },
    {
      title: "Sắp Hết Hàng",
      value: "0",
      icon: AlertTriangle,
      href: "/admin/products?filter=low_stock",
      color: "bg-amber-500",
    },
  ];

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="h-8 w-8 text-indigo-600 animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Tổng quan Cửa Hàng</h1>
          <p className="text-sm text-slate-500 mt-1">
            Theo dõi trạng thái đơn hàng, doanh thu và thống kê.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {statCards.map((card) => (
          <Link
            key={card.title}
            href={card.href}
            className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm hover:shadow-md transition-shadow group flex flex-col justify-between"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase text-slate-500 tracking-wider">
                {card.title}
              </span>
              <div className={`p-2 rounded-lg text-white ${card.color}`}>
                <card.icon className="h-5 w-5" />
              </div>
            </div>
            <div className="mt-4">
              <div className="text-2xl font-extrabold text-slate-900 truncate">
                {card.value}
              </div>
              <div className="flex items-center justify-between mt-1 text-xs">
                <span className="text-slate-400 font-medium">
                  {card.subtext || "Chỉ số hoạt động"}
                </span>
                <span className="font-semibold text-indigo-600 group-hover:translate-x-0.5 transition-transform flex items-center">
                  Chi tiết <ArrowUpRight className="h-3 w-3 ml-0.5" />
                </span>
              </div>
            </div>
          </Link>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
          <h2 className="text-base font-bold text-slate-900 mb-4">Doanh Thu 7 Ngày Qua</h2>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={mockRevenueData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#64748b' }} dy={10} />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#64748b' }} tickFormatter={(value) => `${value / 1000000}M`} dx={-10} />
                <Tooltip cursor={{ fill: 'transparent' }} contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }} />
                <Line type="monotone" dataKey="total" stroke="var(--tenant-primary)" strokeWidth={3} dot={false} activeDot={{ r: 6, fill: "var(--tenant-primary)" }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
          <h2 className="text-base font-bold text-slate-900 mb-4">Top Sản Phẩm Bán Chạy</h2>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={mockTopProducts} layout="vertical" margin={{ top: 0, right: 0, bottom: 0, left: 40 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#e2e8f0" />
                <XAxis type="number" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#64748b' }} />
                <YAxis dataKey="name" type="category" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#64748b' }} width={80} />
                <Tooltip cursor={{ fill: '#f1f5f9' }} contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }} />
                <Bar dataKey="sales" fill="var(--tenant-primary)" radius={[0, 4, 4, 0]} barSize={24} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
