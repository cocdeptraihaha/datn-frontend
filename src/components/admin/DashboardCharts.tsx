"use client";

import { useState } from "react";
import { ShoppingBag, TrendingUp } from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AdminCard, EmptyState } from "@/components/admin/AdminUI";

export type RevenuePoint = { name: string; total: number };
export type OrdersPoint = { name: string; total: number };

const money = new Intl.NumberFormat("vi-VN", {
  style: "currency",
  currency: "VND",
  maximumFractionDigits: 0,
});

const compactNumber = (value: number) => {
  if (value >= 1_000_000_000) return `${(value / 1_000_000_000).toFixed(1)}tỷ`;
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(0)}tr`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(0)}k`;
  return `${value}`;
};

const statusOrder = ["completed", "confirmed", "open", "cancelled"] as const;

const statusMeta: Record<string, { label: string; color: string }> = {
  completed: { label: "Hoàn tất", color: "var(--app-success)" },
  confirmed: { label: "Đã xác nhận", color: "var(--app-info)" },
  open: { label: "Chờ xử lý", color: "var(--app-warning)" },
  cancelled: { label: "Đã hủy", color: "var(--app-danger)" },
};

function ChartTooltip({
  active,
  payload,
  label,
  valueFormatter,
}: {
  active?: boolean;
  payload?: Array<{ value: number; name: string }>;
  label?: string;
  valueFormatter: (value: number) => string;
}) {
  if (!active || !payload || payload.length === 0) return null;

  return (
    <div className="rounded-xl border border-[var(--app-border)] bg-[var(--app-popover)] px-3 py-2 text-[var(--app-popover-foreground)] shadow-pop">
      <p className="text-[11px] font-medium text-[var(--app-muted-foreground)]">{label}</p>
      <p className="mt-0.5 text-sm font-semibold text-[var(--app-popover-foreground)]">
        {valueFormatter(Number(payload[0]?.value ?? 0))}
      </p>
    </div>
  );
}

function RevenueCard({
  orderValue,
  orders,
  groupLabel,
  periodLabel,
}: {
  orderValue: RevenuePoint[];
  orders: OrdersPoint[];
  groupLabel: string;
  periodLabel: string;
}) {
  const [mode, setMode] = useState<"revenue" | "orders">("revenue");
  const data = mode === "revenue" ? orderValue : orders;
  const hasData = data.some((point) => point.total > 0);

  return (
    <AdminCard className="min-w-0 xl:col-span-2">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--app-border)] px-5 py-4">
        <div>
          <h2 className="text-sm font-semibold text-[var(--app-card-foreground)]">Giá trị đơn đặt &amp; số đơn</h2>
          <p className="mt-0.5 text-xs text-[var(--app-muted-foreground)]">
            {mode === "revenue"
              ? `Tổng giá trị đơn đặt theo ${groupLabel} (không phải tiền đã thu)`
              : `Số đơn (gồm đơn hủy) theo ${groupLabel}`}{" "}
            trong kỳ {periodLabel}
          </p>
        </div>
        <div className="flex rounded-lg border border-[var(--app-border)] bg-[var(--app-muted)] p-0.5">
          {(
            [
              ["revenue", "Giá trị đơn"],
              ["orders", "Đơn hàng"],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              onClick={() => setMode(value)}
              aria-pressed={mode === value}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] ${
                mode === value
                  ? "bg-[var(--app-card)] text-[var(--app-card-foreground)] shadow-sm"
                  : "text-[var(--app-muted-foreground)] hover:text-[var(--app-card-foreground)]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="p-4 sm:p-5">
        {!hasData ? (
          <EmptyState
            icon={TrendingUp}
            title="Chưa có dữ liệu"
            description={mode === "revenue" ? "Giá trị đơn chưa hủy sẽ xuất hiện trong kỳ đã chọn." : "Đơn hàng sẽ xuất hiện khi có đơn trong kỳ đã chọn."}
          />
        ) : (
          <div className="h-[245px] w-full sm:h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                <defs>
                  <linearGradient id="revenueFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--app-primary)" stopOpacity={0.22} />
                    <stop offset="100%" stopColor="var(--app-primary)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} stroke="var(--app-border)" />
                <XAxis
                  dataKey="name"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 11, fill: "var(--app-muted-foreground)" }}
                  interval={Math.max(0, Math.floor(data.length / 6) - 1)}
                  dy={8}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 11, fill: "var(--app-muted-foreground)" }}
                  tickFormatter={(value) =>
                    mode === "revenue" ? compactNumber(Number(value)) : `${value}`
                  }
                  width={44}
                />
                <Tooltip
                  cursor={{ stroke: "var(--app-primary)", strokeDasharray: "4 4", strokeOpacity: 0.4 }}
                  content={
                    <ChartTooltip
                      valueFormatter={(value) =>
                        mode === "revenue" ? money.format(value) : `${value} đơn`
                      }
                    />
                  }
                />
                <Area
                  type="monotone"
                  dataKey="total"
                  stroke="var(--app-primary)"
                  strokeWidth={2.2}
                  fill="url(#revenueFill)"
                  activeDot={{ r: 4, strokeWidth: 2, stroke: "var(--app-card)" }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </AdminCard>
  );
}

function StatusCard({ statusCounts, periodLabel }: { statusCounts: Record<string, number>; periodLabel: string }) {
  const entries = statusOrder.map((status) => ({
    key: status,
    label: statusMeta[status].label,
    color: statusMeta[status].color,
    value: Number(statusCounts[status] ?? 0),
  }));

  const total = entries.reduce((sum, entry) => sum + entry.value, 0);

  return (
    <AdminCard className="min-w-0">
      <div className="border-b border-[var(--app-border)] px-5 py-4">
        <h2 className="text-sm font-semibold text-[var(--app-card-foreground)]">Trạng thái đơn hàng</h2>
        <p className="mt-0.5 text-xs text-[var(--app-muted-foreground)]">Trạng thái hiện tại của đơn tạo trong kỳ {periodLabel}</p>
      </div>

      <div className="p-5">
        {total === 0 ? (
          <EmptyState
            icon={ShoppingBag}
            title="Chưa có đơn hàng"
            description="Đơn hàng mới sẽ được phân bổ theo trạng thái tại đây."
          />
        ) : (
          <>
            <div className="relative mx-auto h-[190px] w-full max-w-[240px]">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={entries.filter((entry) => entry.value > 0)}
                    dataKey="value"
                    nameKey="label"
                    innerRadius={62}
                    outerRadius={88}
                    paddingAngle={2}
                    strokeWidth={0}
                  >
                    {entries
                      .filter((entry) => entry.value > 0)
                      .map((entry) => (
                        <Cell key={entry.key} fill={entry.color} />
                      ))}
                  </Pie>
                  <Tooltip
                    content={<ChartTooltip valueFormatter={(value) => `${value} đơn`} />}
                  />
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-2xl font-semibold tracking-tight text-[var(--app-card-foreground)]">
                  {total.toLocaleString("vi-VN")}
                </span>
                <span className="text-[11px] font-medium text-[var(--app-muted-foreground)]">đơn hàng</span>
              </div>
            </div>

            <ul className="mt-4 space-y-2">
              {entries.map((entry) => (
                <li key={entry.key} className="flex items-center gap-2 text-xs">
                  <span
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{ backgroundColor: entry.color }}
                  />
                  <span className="text-[var(--app-muted-foreground)]">{entry.label}</span>
                  <span className="ml-auto font-semibold text-[var(--app-card-foreground)]">
                    {entry.value.toLocaleString("vi-VN")}
                  </span>
                  <span className="w-10 text-right text-[var(--app-muted-foreground)]">
                    {total > 0 ? `${Math.round((entry.value / total) * 100)}%` : "0%"}
                  </span>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </AdminCard>
  );
}

export default function DashboardCharts({
  orderValue,
  orders,
  statusCounts,
  groupLabel = "ngày",
  periodLabel = "30 ngày gần đây",
}: {
  orderValue: RevenuePoint[];
  orders: OrdersPoint[];
  statusCounts: Record<string, number>;
  groupLabel?: string;
  periodLabel?: string;
}) {
  return (
    <section className="grid gap-3 xl:grid-cols-3">
      <RevenueCard
        orderValue={orderValue}
        orders={orders}
        groupLabel={groupLabel}
        periodLabel={periodLabel}
      />
      <StatusCard statusCounts={statusCounts} periodLabel={periodLabel} />
    </section>
  );
}

