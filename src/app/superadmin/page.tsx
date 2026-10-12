"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Building2,
  Users,
  CreditCard,
  ArrowUpRight,
  RefreshCw,
  Layers,
} from "lucide-react";
import api from "@/lib/api";
import { toast } from "sonner";

interface DashboardData {
  metrics: {
    total_tenants: number;
    active_tenants: number;
    suspended_tenants: number;
    total_users: number;
    total_super_admins: number;
    total_plans: number;
    active_subscriptions: number;
  };
  recent_tenants: Array<{
    id: string;
    status: string;
    created_at: string;
    domains: Array<{ domain: string }>;
    users: Array<{ name: string; email: string }>;
    active_subscription?: {
      plan?: {
        name: string;
        price: number;
      };
    };
  }>;
  plan_breakdown: Array<{
    id: number;
    name: string;
    slug: string;
    price: number;
    subscriptions_count: number;
  }>;
}

export default function SuperAdminDashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchDashboard = async () => {
    setLoading(true);
    try {
      const res = await api.get("/superadmin/dashboard");
      setData(res.data);
    } catch (error: unknown) {
      toast.error(
        (error as { response?: { data?: { message?: string } } }).response?.data?.message || "Không thể tải dữ liệu Super Admin Dashboard"
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const load = async () => {
      await fetchDashboard();
    };
    load();
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="flex flex-col items-center gap-3">
          <RefreshCw className="h-8 w-8 animate-spin text-rose-600" />
          <p className="text-sm font-medium text-slate-500">Đang tải số liệu Platform...</p>
        </div>
      </div>
    );
  }

  const metrics = data?.metrics;

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-rose-950 rounded-2xl p-6 text-white shadow-md flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <span className="px-2.5 py-1 rounded-full bg-rose-500/20 text-rose-300 border border-rose-500/30 text-xs font-semibold uppercase tracking-wider">
            Platform Command Center
          </span>
          <h1 className="text-2xl font-black tracking-tight mt-2 text-white">
            Tổng Quan Nền Tảng Multi-Tenant SaaS
          </h1>
          <p className="text-slate-300 text-sm mt-1 max-w-2xl">
            Giám sát sức khỏe hệ thống, tăng trưởng cửa hàng tenant, doanh thu gói cước và bảo mật tài khoản.
          </p>
        </div>
        <button
          onClick={fetchDashboard}
          className="flex items-center gap-2 bg-white/10 hover:bg-white/20 px-4 py-2 rounded-xl text-sm font-semibold transition-colors border border-white/10 self-start md:self-auto"
        >
          <RefreshCw className="h-4 w-4" />
          Làm mới
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 mb-3">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Tổng Cửa Hàng
            </span>
            <div className="p-2 bg-indigo-50 text-indigo-600 rounded-lg">
              <Building2 className="h-5 w-5" />
            </div>
          </div>
          <div className="text-3xl font-black text-slate-900">{metrics?.total_tenants ?? 0}</div>
          <div className="flex items-center gap-2 mt-2 text-xs">
            <span className="text-emerald-600 font-semibold">{metrics?.active_tenants ?? 0} hoạt động</span>
            <span className="text-slate-300">•</span>
            <span className="text-rose-600 font-semibold">{metrics?.suspended_tenants ?? 0} tạm khóa</span>
          </div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 mb-3">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Người Dùng Hệ Thống
            </span>
            <div className="p-2 bg-blue-50 text-blue-600 rounded-lg">
              <Users className="h-5 w-5" />
            </div>
          </div>
          <div className="text-3xl font-black text-slate-900">{metrics?.total_users ?? 0}</div>
          <div className="flex items-center gap-2 mt-2 text-xs text-slate-500">
            <span className="text-rose-600 font-bold">{metrics?.total_super_admins ?? 0}</span> Super Admins
          </div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 mb-3">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Subscriptions Đang Chạy
            </span>
            <div className="p-2 bg-emerald-50 text-emerald-600 rounded-lg">
              <CreditCard className="h-5 w-5" />
            </div>
          </div>
          <div className="text-3xl font-black text-slate-900">{metrics?.active_subscriptions ?? 0}</div>
          <div className="flex items-center gap-2 mt-2 text-xs text-slate-500">
            Đăng ký gói cước hoạt động
          </div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 mb-3">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Gói Cước SaaS
            </span>
            <div className="p-2 bg-amber-50 text-amber-600 rounded-lg">
              <Layers className="h-5 w-5" />
            </div>
          </div>
          <div className="text-3xl font-black text-slate-900">{metrics?.total_plans ?? 0}</div>
          <div className="flex items-center gap-2 mt-2 text-xs text-slate-500">
            Gói dịch vụ kích hoạt
          </div>
        </div>
      </div>

      {/* Grid Content: Recent Tenants & Plan Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recent Tenants */}
        <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 shadow-sm p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Building2 className="h-5 w-5 text-rose-600" />
              Cửa Hàng Mới Khởi Tạo
            </h2>
            <Link
              href="/superadmin/tenants"
              className="text-xs font-semibold text-rose-600 hover:text-rose-700 flex items-center gap-1"
            >
              Xem tất cả <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="divide-y divide-slate-100 overflow-x-auto">
            {data?.recent_tenants && data.recent_tenants.length > 0 ? (
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="text-slate-400 text-xs font-bold uppercase">
                    <th className="pb-3">Tenant ID</th>
                    <th className="pb-3">Domain</th>
                    <th className="pb-3">Chủ Sở Hữu</th>
                    <th className="pb-3">Gói Cước</th>
                    <th className="pb-3 text-right">Trạng thái</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.recent_tenants.map((t) => (
                    <tr key={t.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 font-semibold text-slate-900">{t.id}</td>
                      <td className="py-3 text-slate-600 text-xs font-mono">
                        {t.domains?.[0]?.domain || "N/A"}
                      </td>
                      <td className="py-3 text-slate-600 text-xs">
                        {t.users?.[0]?.email || "Chưa gán"}
                      </td>
                      <td className="py-3">
                        <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-xs font-medium">
                          {t.active_subscription?.plan?.name || "Free/Chưa gán"}
                        </span>
                      </td>
                      <td className="py-3 text-right">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold ${
                            t.status === "active"
                              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                              : "bg-rose-50 text-rose-700 border border-rose-200"
                          }`}
                        >
                          {t.status === "active" ? "Hoạt động" : "Tạm khóa"}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p className="text-sm text-slate-500 py-4 text-center">Chưa có tenant nào.</p>
            )}
          </div>
        </div>

        {/* Plan Breakdown */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Layers className="h-5 w-5 text-indigo-600" />
              Phân Bố Gói Cước
            </h2>
            <Link
              href="/superadmin/plans"
              className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 flex items-center gap-1"
            >
              Quản lý <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="space-y-3">
            {data?.plan_breakdown && data.plan_breakdown.length > 0 ? (
              data.plan_breakdown.map((p) => (
                <div
                  key={p.id}
                  className="p-3 rounded-lg border border-slate-100 bg-slate-50 flex items-center justify-between"
                >
                  <div>
                    <div className="font-bold text-slate-800 text-sm">{p.name}</div>
                    <div className="text-xs text-slate-500 font-medium">
                      {Number(p.price).toLocaleString("vi-VN")} đ / tháng
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="text-lg font-black text-indigo-600">
                      {p.subscriptions_count}
                    </span>
                    <span className="text-xs text-slate-400 block">tenants</span>
                  </div>
                </div>
              ))
            ) : (
              <p className="text-sm text-slate-500 text-center py-4">Chưa có gói cước nào.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
