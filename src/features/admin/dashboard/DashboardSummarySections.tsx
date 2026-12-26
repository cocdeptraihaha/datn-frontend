"use client";

import type { LucideIcon } from "lucide-react";
import Link from "next/link";
import {
  AlertTriangle, ArrowRight, Banknote, History, Package, ShoppingBag,
  TriangleAlert, UserRound, Wallet,
} from "lucide-react";
import { AdminCard } from "@/components/admin/AdminUI";
import { formatMoney, type DashboardData, type DashboardMeasures, type KpiValue } from "./dashboard-format";

type Can = (permission: string) => boolean;
const count = (value: number) => value.toLocaleString("vi-VN");

function ActionTile({ label, value, detail, icon: Icon, href }: {
  label: string;
  value: number;
  detail: string;
  icon: LucideIcon;
  href?: string;
}) {
  const body = (
    <div className="flex min-h-24 items-start gap-3 p-3 sm:p-4">
      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${value > 0 ? "bg-[var(--app-warning-bg)] text-[var(--app-warning)]" : "bg-[var(--app-muted)] text-[var(--app-muted-foreground)]"}`}>
        <Icon className="h-4 w-4" aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-xs font-medium text-[var(--app-muted-foreground)]">{label}</p>
        <p className="mt-0.5 text-xl font-semibold tabular-nums text-[var(--app-card-foreground)]">{count(value)}</p>
        <p className="mt-1 text-xs leading-snug text-[var(--app-muted-foreground)]">{detail}</p>
      </div>
      {href && <ArrowRight aria-hidden="true" className="mt-1 h-4 w-4 shrink-0 text-[var(--app-muted-foreground)]" />}
    </div>
  );
  return (
    <AdminCard className="h-full" hover={Boolean(href)}>
      {href ? <Link className="block h-full rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]" href={href}>{body}</Link> : body}
    </AdminCard>
  );
}

export function DashboardActionQueue({ data, can }: { data: DashboardData; can: Can }) {
  const actions = data.action_counts;
  const measures = data.measures;
  const generatedAt = data.generated_at
    ? new Intl.DateTimeFormat("vi-VN", {
        timeZone: "Asia/Ho_Chi_Minh", dateStyle: "short", timeStyle: "short",
      }).format(new Date(data.generated_at))
    : undefined;

  return (
    <section aria-labelledby="dashboard-actions-heading" className="space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-1">
        <h2 id="dashboard-actions-heading" className="text-lg font-semibold text-[var(--app-card-foreground)]">Cần xử lý ngay</h2>
        <p className="text-xs text-[var(--app-muted-foreground)]">Toàn cửa hàng · không phụ thuộc kỳ báo cáo{generatedAt ? ` · dữ liệu lúc ${generatedAt}` : ""}</p>
      </div>
      {actions ? (
        <div className="grid gap-3 md:grid-cols-3">
          <ActionTile label="Đơn chờ xử lý" value={actions.open_orders} detail="Đơn mới chưa xác nhận" icon={ShoppingBag} href={can("orders.view") ? "/admin/orders?status=open" : undefined} />
          <ActionTile label="Tồn kho thấp" value={actions.low_stock_items} detail={`Biến thể theo địa điểm có tồn khả dụng ≤ ${actions.low_stock_threshold}`} icon={Package} href={can("inventory.view") ? "/admin/inventory?low_stock=1" : undefined} />
          <ActionTile label="Đối soát đang mở" value={actions.open_reconciliations} detail="Ngoại lệ thanh toán cần xử lý" icon={TriangleAlert} href={can("orders.view") ? "/admin/payments/reconciliations?status=open" : undefined} />
        </div>
      ) : (
        <p className="rounded-lg border border-[var(--app-border)] p-3 text-sm text-[var(--app-muted-foreground)]">Chưa có dữ liệu tác vụ hiện tại.</p>
      )}
      {measures && measures.cod_pending_remittance_dong > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] px-4 py-3 text-sm">
          <div className="flex items-start gap-2 text-[var(--app-warning)]">
            <AlertTriangle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
            <span>COD đã thu, chờ shop nhận tiền: <strong>{formatMoney(measures.cod_pending_remittance_dong)}</strong></span>
          </div>
          {can("orders.view") && <Link href="/admin/orders?cod_pending_remittance=1" className="inline-flex min-h-9 items-center gap-1 text-xs font-semibold underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]">Xem đơn cần đối soát <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>}
        </div>
      ) : null}
    </section>
  );
}

function CompareKpi({ metric }: { metric?: KpiValue }) {
  if (!metric) return null;
  if (metric.previous_value === 0) {
    return <p className="text-xs font-semibold text-[var(--app-muted-foreground)]">{metric.value > 0 ? "Mới phát sinh" : "Không phát sinh"}</p>;
  }
  if (typeof metric.change !== "number") return null;
  return (
    <p className={`text-xs font-semibold ${metric.change > 0 ? "text-[var(--app-success)]" : metric.change < 0 ? "text-[var(--app-danger)]" : "text-[var(--app-muted-foreground)]"}`}>
      <span aria-label={metric.change > 0 ? "Tăng" : metric.change < 0 ? "Giảm" : "Không đổi"}>
        {metric.change > 0 ? "+" : ""}{metric.change.toLocaleString("vi-VN")}%
      </span>
    </p>
  );
}

function MetricCard({ label, value, detail, metric, icon: Icon }: {
  label: string;
  value: string;
  detail: string;
  metric?: KpiValue;
  icon: LucideIcon;
}) {
  return (
    <AdminCard className="min-w-0">
      <div className="space-y-2 p-3 sm:p-4">
        <div className="flex items-center gap-2">
          <Icon aria-hidden="true" className="h-4 w-4 shrink-0 text-[var(--app-muted-foreground)]" />
          <p className="text-xs font-medium text-[var(--app-muted-foreground)]">{label}</p>
        </div>
        <p className="break-words text-xl font-semibold tabular-nums tracking-tight text-[var(--app-card-foreground)] sm:text-2xl">{value}</p>
        <CompareKpi metric={metric} />
        <p className="text-xs leading-snug text-[var(--app-muted-foreground)]">{detail}</p>
      </div>
    </AdminCard>
  );
}

export function DashboardPeriodMetrics({ data }: { data: DashboardData }) {
  const { kpis, measures } = data;
  return (
    <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
      <MetricCard label="Giá trị đơn đặt" value={formatMoney(kpis.total_revenue.value)} metric={kpis.total_revenue} detail="Theo ngày tạo đơn, không gồm đơn hủy." icon={Wallet} />
      <MetricCard label="Số đơn" value={count(kpis.total_orders.value)} metric={kpis.total_orders} detail="Toàn bộ đơn tạo trong kỳ, gồm đơn hủy." icon={ShoppingBag} />
      <MetricCard label="Tiền thực thu" value={measures ? formatMoney(measures.real_receipt_dong) : "—"} metric={kpis.total_receipts} detail="COD đã chuyển + chuyển khoản xác nhận; không gồm tiền thử hay trừ hoàn tiền." icon={Banknote} />
      <MetricCard label="Khách hàng mới" value={count(kpis.total_customers.value)} metric={kpis.total_customers} detail="Tạo hồ sơ khách hàng lần đầu." icon={UserRound} />
    </div>
  );
}

export function DashboardFinancialDetails({ measures, incompleteHistory }: {
  measures?: DashboardMeasures;
  incompleteHistory: boolean;
}) {
  if (!measures) return null;

  return (
    <details className="admin-card rounded-xl">
      <summary className="cursor-pointer rounded-xl px-4 py-3 text-sm font-semibold text-[var(--app-card-foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]">Chi tiết tài chính và chất lượng dữ liệu</summary>
      <div className="space-y-4 border-t border-[var(--app-border)] p-4">
        <div>
          <h3 className="text-sm font-semibold text-[var(--app-card-foreground)]">Thành phần của tiền thực thu</h3>
          <dl className="mt-2 grid grid-cols-2 gap-3">
            <div><dt className="text-xs text-[var(--app-muted-foreground)]">COD đã chuyển</dt><dd className="font-semibold tabular-nums">{formatMoney(measures.cod_remitted_dong)}</dd></div>
            <div><dt className="text-xs text-[var(--app-muted-foreground)]">Chuyển khoản đã nhận</dt><dd className="font-semibold tabular-nums">{formatMoney(measures.bank_received_dong)}</dd></div>
          </dl>
          <p className="mt-2 text-xs text-[var(--app-muted-foreground)]">Hai khoản đã nằm trong tiền thực thu. Tiền hoàn trả thật đã xác nhận trong kỳ: {formatMoney(measures.refunded_dong ?? 0)} (không trừ vào chỉ số thực thu).</p>
        </div>
        <div className="border-t border-[var(--app-border)] pt-3">
          <h3 className="text-sm font-semibold text-[var(--app-card-foreground)]">Giá trị hàng đã bàn giao</h3>
          <p className="mt-1 font-semibold tabular-nums">{formatMoney(measures.goods_revenue_dong)}</p>
          <p className="mt-1 text-xs text-[var(--app-muted-foreground)]">Giá trị hàng sau giảm giá, không gồm phí vận chuyển, theo thời điểm bàn giao và trước hoàn tiền. Không cộng vào tiền thực thu.</p>
        </div>
        {(measures.sandbox_received_dong > 0 || measures.sandbox_orders > 0) && (
          <p className="text-xs text-[var(--app-muted-foreground)]">Sandbox: {count(measures.sandbox_orders)} đơn Bank Hub · {formatMoney(measures.sandbox_received_dong)} giao dịch thử, không tính vào tiền thực thu.</p>
        )}
        {incompleteHistory && (
          <div className="rounded-lg border border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] p-3 text-xs text-[var(--app-warning)]">
            <p className="flex items-center gap-2 font-semibold"><History className="h-4 w-4" aria-hidden="true" /> Dữ liệu lịch sử chưa đầy đủ</p>
            <p className="mt-1">{count(measures.legacy_unmeasured_orders)} đơn cũ thiếu mốc xác nhận; {count(measures.undated_delivered_orders)} đơn đã giao nhưng thiếu mốc bàn giao, không thể tính đầy đủ theo kỳ.</p>
          </div>
        )}
        <p className="text-xs text-[var(--app-muted-foreground)]">Thuế: {measures.tax_status === "unconfigured" ? "chưa cấu hình hồ sơ thuế" : measures.tax_status}.</p>
      </div>
    </details>
  );
}
