"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import {
  Package,
  FolderTree,
  ShoppingBag,
  DollarSign,
  ArrowUpRight,
  Loader2,
  Clock,
} from "lucide-react";
import api from "@/lib/api";

interface DashboardData {
  metrics: {
    total_orders: number;
    open_orders: number;
    total_revenue: number;
    total_products: number;
    total_categories: number;
    total_customers: number;
  };
  recent_orders: Array<{
    id: number;
    order_number: string;
    customer_name: string;
    grand_total: number;
    status: string;
    financial_status: string;
    created_at: string;
    items: Array<{ id: number; product_name: string; quantity: number }>;
  }>;
}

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
    const load = async () => {
      await fetchDashboardData();
    };
    load();
  }, [fetchDashboardData]);

  const metrics = data?.metrics;

  const statCards = [
    {
      title: "Doanh thu",
      value: metrics ? `${Number(metrics.total_revenue).toLocaleString("vi-VN")} đ` : "0 đ",
      icon: DollarSign,
      href: "/admin/orders",
      color: "bg-emerald-500",
    },
    {
      title: "Đơn hàng",
      value: metrics?.total_orders ?? 0,
      subtext: `${metrics?.open_orders ?? 0} đơn chờ xử lý`,
      icon: ShoppingBag,
      href: "/admin/orders",
      color: "bg-indigo-600",
    },
    {
      title: "Sản phẩm",
      value: metrics?.total_products ?? 0,
      icon: Package,
      href: "/admin/products",
      color: "bg-blue-500",
    },
    {
      title: "Danh mục",
      value: metrics?.total_categories ?? 0,
      icon: FolderTree,
      href: "/admin/categories",
      color: "bg-amber-500",
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Tổng quan Cửa Hàng</h1>
          <p className="text-sm text-slate-500 mt-1">
            Theo dõi trạng thái đơn hàng, doanh thu và cấu hình sản phẩm.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/admin/orders"
            className="inline-flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-sm font-semibold rounded-lg shadow-sm transition-colors"
          >
            <ShoppingBag className="h-4 w-4" />
            Xem đơn hàng
          </Link>
          <Link
            href="/admin/products/new"
            className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold rounded-lg shadow-sm transition-colors"
          >
            <Package className="h-4 w-4" />
            Thêm sản phẩm mới
          </Link>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="h-8 w-8 text-indigo-600 animate-spin" />
        </div>
      ) : (
        <>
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

          {/* Recent Orders Section */}
          <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Clock className="h-5 w-5 text-indigo-600" />
                Đơn Hàng Gần Đây
              </h2>
              <Link
                href="/admin/orders"
                className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 flex items-center gap-1"
              >
                Xem tất cả đơn <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {data?.recent_orders && data.recent_orders.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="text-slate-400 text-xs uppercase font-bold border-b border-slate-100">
                    <tr>
                      <th className="pb-3">Mã đơn</th>
                      <th className="pb-3">Khách hàng</th>
                      <th className="pb-3">Sản phẩm</th>
                      <th className="pb-3">Tổng tiền</th>
                      <th className="pb-3 text-right">Trạng thái</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.recent_orders.map((order) => (
                      <tr key={order.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-3 font-semibold text-slate-900">
                          {order.order_number}
                        </td>
                        <td className="py-3 text-slate-700 text-xs">
                          {order.customer_name}
                        </td>
                        <td className="py-3 text-slate-500 text-xs">
                          {order.items?.length ?? 0} món
                        </td>
                        <td className="py-3 font-semibold text-slate-900">
                          {Number(order.grand_total).toLocaleString("vi-VN")} đ
                        </td>
                        <td className="py-3 text-right">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold ${
                              order.status === "completed"
                                ? "bg-emerald-50 text-emerald-700"
                                : order.status === "cancelled"
                                ? "bg-rose-50 text-rose-700"
                                : "bg-blue-50 text-blue-700"
                            }`}
                          >
                            {order.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-sm text-slate-500 text-center py-6">
                Chưa có đơn hàng nào được ghi nhận.
              </p>
            )}
          </div>
        </>
      )}
    </div>
  );
}
