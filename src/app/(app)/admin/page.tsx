"use client";

import { type ComponentProps } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowRight,
  Banknote,
  CalendarRange,
  FlaskConical,
  History,
  Receipt,
  ShoppingBag,
  TriangleAlert,
  Truck,
  UserRound,
  Wallet,
} from "lucide-react";
import { adminDashboardQueryOptions } from "@/lib/queries";
import { useAdminAccess } from "@/components/admin/AdminAccessProvider";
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

/**
 * Authoritative measures from the backend. All values are whole đồng and
 * already exclude sandbox money; the UI labels them exactly and never re-sums
 * them from order rows.
 */
interface DashboardMeasures {
  window_days: number;
  booked_orders: number;
  goods_revenue_dong: number;
  handover_rule: string;
  real_receipt_dong: number;
  cod_remitted_dong: number;
  bank_received_dong: number;
  sandbox_received_dong: number;
  sandbox_excluded_from_real: boolean;
  cod_pending_remittance_dong: number;
  sandbox_orders: number;
  open_reconciliations: number;
  legacy_unmeasured_orders: number;
  undated_delivered_orders: number;
  tax_status: string;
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
  measures?: DashboardMeasures;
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
  // Dashboard is tenant-keyed so switching shop never reuses another shop's measures.
  const { tenantId } = useAdminAccess();
  const dashboardQuery = useQuery<DashboardData>(adminDashboardQueryOptions(tenantId));
  const data = dashboardQuery.data ?? null;
  const loading = dashboardQuery.isLoading;

  const kpis = data?.kpis;
  const measures = data?.measures;

  const revenueSpark = (data?.revenue_trend ?? []).map((point) => Number(point.revenue));
  const orderSpark = (data?.revenue_trend ?? []).map((point) => Number(point.orders));
  const customerSpark = (data?.customer_trend ?? []).map((point) => Number(point.total));

  // Money cards read authoritative measures, never `kpis.total_revenue` (that
  // legacy value sums order totals by creation date, not handed-over goods).
  const statCards: Array<ComponentProps<typeof StatCard>> = [
    {
      label: "Doanh thu hàng đã bàn giao",
      value: formatMoney(measures?.goods_revenue_dong ?? 0),
      icon: Wallet,
      href: "/admin/orders",
      spark: revenueSpark,
      sparkColor: "#16a34a",
      iconClassName: "bg-emerald-50 text-emerald-600",
      hint: "Giá trị hàng (trừ giảm giá), tính khi đã giao",
    },
    {
      label: "Tiền thực thu",
      value: formatMoney(measures?.real_receipt_dong ?? 0),
      icon: Receipt,
      href: "/admin/orders",
      iconClassName: "bg-sky-50 text-sky-600",
      hint: "COD đã đối soát + chuyển khoản đã xác nhận (không gồm sandbox)",
    },
    {
      label: "COD chờ shop nhận tiền",
      value: formatMoney(measures?.cod_pending_remittance_dong ?? 0),
      icon: Truck,
      href: "/admin/orders?financial_status=pending",
      iconClassName: "bg-amber-50 text-amber-600",
      hint: "Khách đã trả, shop chưa ghi nhận remittance",
    },
    {
      label: "Đơn đã chốt",
      value: Number(measures?.booked_orders ?? kpis?.total_orders.value ?? 0).toLocaleString("vi-VN"),
      icon: ShoppingBag,
      href: "/admin/orders?status=confirmed",
      spark: orderSpark,
      sparkColor: "#0ea5e9",
      iconClassName: "bg-violet-50 text-violet-600",
      hint: "Đơn xác nhận trong 30 ngày, chưa hủy",
    },
  ];

  const secondaryCards: Array<ComponentProps<typeof StatCard>> = [
    {
      label: "Khách hàng mới",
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

  // This 30-day series is order value by created date, not cash received or
  // handed-over goods; the chart labels it accordingly.
  const orderValueChartData = (data?.revenue_trend ?? []).map((point) => ({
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

  const hasIncompleteHistory =
    (measures?.legacy_unmeasured_orders ?? 0) > 0 || (measures?.undated_delivered_orders ?? 0) > 0;

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Bảng điều khiển"
        title="Tổng quan cửa hàng"
        description="Doanh thu hàng đã bàn giao, tiền thực thu và COD chờ đối soát trong 30 ngày gần đây."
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

      <section className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {secondaryCards.map((card) => (
          <StatCard key={card.label} {...card} />
        ))}
        <AdminCard>
          <div className="flex h-full flex-col justify-between gap-2 p-5">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <Banknote className="h-4 w-4 text-slate-400" />
              Đã chuyển khoản (thật)
            </div>
            <p className="text-2xl font-semibold tabular-nums tracking-tight text-slate-900">
              {formatMoney(measures?.bank_received_dong ?? 0)}
            </p>
            <p className="text-xs text-slate-500">Chỉ giao dịch ngân hàng đã xác thực, không gồm sandbox.</p>
          </div>
        </AdminCard>
        <AdminCard>
          <div className="flex h-full flex-col justify-between gap-2 p-5">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <FlaskConical className="h-4 w-4 text-slate-400" />
              Sandbox (không tính thật)
            </div>
            <p className="text-2xl font-semibold tabular-nums tracking-tight text-slate-900">
              {formatMoney(measures?.sandbox_received_dong ?? 0)}
            </p>
            <p className="text-xs text-slate-500">
              {Number(measures?.sandbox_orders ?? 0).toLocaleString("vi-VN")} đơn QR sandbox, tách khỏi tiền thực thu.
            </p>
          </div>
        </AdminCard>
      </section>

      <section className="grid gap-5 sm:grid-cols-2">
        <AdminCard>
          <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
            <div>
              <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <TriangleAlert className="h-4 w-4 text-amber-500" />
                Đối soát thanh toán cần xử lý
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Giao dịch trùng/muộn/lệch tiền hoặc sai tài khoản đang chờ.
              </p>
            </div>
            <Link
              href="/admin/payments/reconciliations"
              className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 hover:text-emerald-700"
            >
              Xem chi tiết
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="p-5">
            <p className="text-3xl font-semibold tabular-nums tracking-tight text-slate-900">
              {Number(measures?.open_reconciliations ?? 0).toLocaleString("vi-VN")}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Ngoại lệ đang mở. Đối soát không tự đổi trạng thái đơn hay tự hoàn tất đơn.
            </p>
          </div>
        </AdminCard>

        <AdminCard>
          <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <History className="h-4 w-4 text-slate-400" />
              Dữ liệu lịch sử chưa đầy đủ
            </h2>
          </div>
          <div className="p-5">
            {hasIncompleteHistory ? (
              <ul className="space-y-2 text-xs text-slate-600">
                <li>
                  <strong className="text-slate-900">
                    {Number(measures?.legacy_unmeasured_orders ?? 0).toLocaleString("vi-VN")}
                  </strong>{" "}
                  đơn cũ không có mốc xác nhận/bàn giao — không đưa vào doanh thu bàn giao.
                </li>
                <li>
                  <strong className="text-slate-900">
                    {Number(measures?.undated_delivered_orders ?? 0).toLocaleString("vi-VN")}
                  </strong>{" "}
                  đơn đã giao nhưng thiếu mốc bàn giao — đo chưa đầy đủ.
                </li>
              </ul>
            ) : (
              <p className="text-xs text-slate-500">Không có đơn lịch sử thiếu mốc trong cửa hàng.</p>
            )}
            <p className="mt-3 text-[11px] text-slate-400">
              Thuế: {measures?.tax_status === "unconfigured" ? "chưa cấu hình hồ sơ thuế" : measures?.tax_status}
            </p>
          </div>
        </AdminCard>
      </section>

      <DashboardCharts
        orderValue={orderValueChartData}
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
                    <th className="px-5 py-3 text-right font-medium">Giá trị đơn</th>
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
