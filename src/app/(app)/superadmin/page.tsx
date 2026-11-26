"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, RefreshCw } from "lucide-react";
import api from "@/lib/api";
import { unwrapData } from "@/lib/apiEnvelope";
import { queryKeys } from "@/lib/queries";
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
  const dashboardQuery = useQuery({
    queryKey: queryKeys.superadminDashboard,
    queryFn: async () =>
      unwrapData<DashboardData>((await api.get("/superadmin/dashboard")).data),
  });
  const data: DashboardData | null = dashboardQuery.data ?? null;
  const loading = dashboardQuery.isLoading;

  useEffect(() => {
    if (!dashboardQuery.isError) return;
    toast.error(
      (dashboardQuery.error as { response?: { data?: { message?: string } } }).response?.data
        ?.message || "Không thể tải dữ liệu Super Admin Dashboard",
    );
  }, [dashboardQuery.isError, dashboardQuery.error]);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <RefreshCw className="h-6 w-6 animate-spin text-slate-900" />
      </div>
    );
  }

  const metrics = data?.metrics;

  return (
    <div className="max-w-6xl mx-auto space-y-12">
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-slate-200 pb-8">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-slate-900">
            Tổng quan nền tảng
          </h1>
          <p className="text-base text-slate-600 mt-2">
            Giám sát cửa hàng, tài khoản và các gói dịch vụ.
          </p>
        </div>
        <button
          onClick={() => void dashboardQuery.refetch()}
          className="flex items-center gap-2 text-sm font-medium text-slate-700 hover:text-slate-900 transition-colors bg-slate-100 hover:bg-slate-200 px-4 py-2 rounded-md"
        >
          <RefreshCw className="h-4 w-4" />
          Làm mới
        </button>
      </header>

      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
        <div className="flex flex-col">
          <h2 className="text-sm font-medium text-slate-600">Tổng cửa hàng</h2>
          <div className="mt-2 text-4xl font-semibold tracking-tight text-slate-900">
            {metrics?.total_tenants ?? 0}
          </div>
          <div className="mt-2 text-sm text-slate-500">
            {metrics?.active_tenants ?? 0} hoạt động, {metrics?.suspended_tenants ?? 0} tạm khóa
          </div>
        </div>

        <div className="flex flex-col">
          <h2 className="text-sm font-medium text-slate-600">Người dùng</h2>
          <div className="mt-2 text-4xl font-semibold tracking-tight text-slate-900">
            {metrics?.total_users ?? 0}
          </div>
          <div className="mt-2 text-sm text-slate-500">
            Bao gồm {metrics?.total_super_admins ?? 0} Super Admins
          </div>
        </div>

        <div className="flex flex-col">
          <h2 className="text-sm font-medium text-slate-600">Gói đang chạy</h2>
          <div className="mt-2 text-4xl font-semibold tracking-tight text-slate-900">
            {metrics?.active_subscriptions ?? 0}
          </div>
          <div className="mt-2 text-sm text-slate-500">
            Subscriptions hoạt động
          </div>
        </div>

        <div className="flex flex-col">
          <h2 className="text-sm font-medium text-slate-600">Các gói cước</h2>
          <div className="mt-2 text-4xl font-semibold tracking-tight text-slate-900">
            {metrics?.total_plans ?? 0}
          </div>
          <div className="mt-2 text-sm text-slate-500">
            Gói dịch vụ có sẵn
          </div>
        </div>
      </section>

      <section className="grid grid-cols-1 lg:grid-cols-3 gap-12 pt-8 border-t border-slate-200">
        <div className="lg:col-span-2 space-y-6">
          <div className="flex items-center justify-between">
            <h3 className="text-xl font-medium text-slate-900">
              Cửa hàng mới
            </h3>
            <Link
              href="/superadmin/tenants"
              className="text-sm font-medium text-slate-900 hover:underline flex items-center gap-1"
            >
              Xem tất cả <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="overflow-x-auto">
            {data?.recent_tenants && data.recent_tenants.length > 0 ? (
              <table className="w-full text-left text-sm border-collapse">
                <thead>
                  <tr className="border-b border-slate-200">
                    <th className="py-3 font-medium text-slate-500 w-1/4">ID</th>
                    <th className="py-3 font-medium text-slate-500">Domain</th>
                    <th className="py-3 font-medium text-slate-500">Gói cước</th>
                    <th className="py-3 font-medium text-slate-500 text-right">Trạng thái</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.recent_tenants.map((t) => (
                    <tr key={t.id} className="group">
                      <td className="py-4 font-medium text-slate-900">{t.id}</td>
                      <td className="py-4 text-slate-600">
                        {t.domains?.[0]?.domain || "N/A"}
                      </td>
                      <td className="py-4 text-slate-600">
                        {t.active_subscription?.plan?.name || "Chưa gán"}
                      </td>
                      <td className="py-4 text-right">
                        <span
                          className={`inline-flex px-2 py-1 text-xs font-medium ${
                            t.status === "active"
                              ? "text-slate-900 bg-slate-100"
                              : "text-red-700 bg-red-50"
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
              <p className="text-sm text-slate-500 py-4">Chưa có cửa hàng nào.</p>
            )}
          </div>
        </div>

        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h3 className="text-xl font-medium text-slate-900">
              Phân bố gói cước
            </h3>
            <Link
              href="/superadmin/plans"
              className="text-sm font-medium text-slate-900 hover:underline flex items-center gap-1"
            >
              Quản lý <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="space-y-4">
            {data?.plan_breakdown && data.plan_breakdown.length > 0 ? (
              data.plan_breakdown.map((p) => (
                <div
                  key={p.id}
                  className="flex items-baseline justify-between py-3 border-b border-slate-100 last:border-0"
                >
                  <div>
                    <div className="font-medium text-slate-900">{p.name}</div>
                    <div className="text-sm text-slate-500 mt-1">
                      {Number(p.price).toLocaleString("vi-VN")} đ / tháng
                    </div>
                  </div>
                  <div className="text-right flex items-baseline gap-2">
                    <span className="text-xl font-semibold text-slate-900">
                      {p.subscriptions_count}
                    </span>
                    <span className="text-sm text-slate-500">cửa hàng</span>
                  </div>
                </div>
              ))
            ) : (
              <p className="text-sm text-slate-500 py-4">Chưa có gói cước nào.</p>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
