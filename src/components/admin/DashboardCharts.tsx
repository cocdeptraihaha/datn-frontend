"use client";

import { Package, TrendingUp } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

export type RevenuePoint = { name: string; total: number };
export type TopProductPoint = { name: string; sales: number };

/**
 * Split into its own chunk: recharts is heavy and the dashboard KPIs are
 * usable before the charts arrive.
 */
export default function DashboardCharts({
  revenue,
  topProducts,
}: {
  revenue: RevenuePoint[];
  topProducts: TopProductPoint[];
}) {
  return (
    <section className="grid grid-cols-1 lg:grid-cols-2 gap-12">
      <div className="space-y-6">
        <h3 className="text-xl font-medium text-slate-900">Doanh thu 30 ngày qua</h3>
        {revenue.length === 0 ? (
          <div className="flex h-72 w-full flex-col items-center justify-center rounded-lg border border-dashed border-slate-200 text-slate-400">
            <TrendingUp className="h-8 w-8" />
            <p className="mt-2 text-sm">Không có dữ liệu</p>
          </div>
        ) : (
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={revenue}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 13, fill: "#64748b" }} dy={10} />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 13, fill: "#64748b" }} tickFormatter={(value) => `${value / 1000000}M`} dx={-10} />
                <Tooltip cursor={{ fill: "transparent" }} contentStyle={{ borderRadius: "0", border: "1px solid #e2e8f0", boxShadow: "none" }} />
                <Line type="monotone" dataKey="total" stroke="var(--tenant-primary, #0f172a)" strokeWidth={2} dot={{ r: 4, fill: "var(--tenant-primary, #0f172a)" }} activeDot={{ r: 6 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      <div className="space-y-6">
        <h3 className="text-xl font-medium text-slate-900">Top sản phẩm</h3>
        {topProducts.length === 0 ? (
          <div className="flex h-72 w-full flex-col items-center justify-center rounded-lg border border-dashed border-slate-200 text-slate-400">
            <Package className="h-8 w-8" />
            <p className="mt-2 text-sm">Không có dữ liệu</p>
          </div>
        ) : (
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={topProducts} layout="vertical" margin={{ top: 0, right: 0, bottom: 0, left: 40 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#e2e8f0" />
                <XAxis type="number" axisLine={false} tickLine={false} tick={{ fontSize: 13, fill: "#64748b" }} />
                <YAxis dataKey="name" type="category" axisLine={false} tickLine={false} tick={{ fontSize: 13, fill: "#64748b" }} width={120} />
                <Tooltip cursor={{ fill: "#f8fafc" }} contentStyle={{ borderRadius: "0", border: "1px solid #e2e8f0", boxShadow: "none" }} />
                <Bar dataKey="sales" fill="var(--tenant-primary, #0f172a)" barSize={20} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </section>
  );
}
