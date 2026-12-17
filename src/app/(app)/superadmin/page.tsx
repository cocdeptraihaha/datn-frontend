"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Building2,
  CreditCard,
  LifeBuoy,
  Receipt,
  RefreshCw,
  Store,
  Users,
} from "lucide-react";
import api from "@/lib/api";
import { unwrapData } from "@/lib/apiEnvelope";
import { formatMoney } from "@/lib/format";
import { unwrapMeta } from "@/lib/apiEnvelope";
import { useSuperAdminAccess } from "@/components/superadmin/SuperAdminAccess";
import {
  AccessDeniedBlock,
  ApiUnavailableBlock,
  EmptyBlock,
  ErrorBlock,
  KpiCard,
  LoadingBlock,
  Notice,
  PageHeader,
  Panel,
  SA_BTN,
  SA_FOCUS,
  SA_LINK,
  SA_MUTED,
  SA_PANEL,
  SA_SELECT,
  SA_TD,
  SA_TH,
  StatusBadge,
  TableShell,
} from "@/components/superadmin/ui";
import { PERMISSIONS } from "@/lib/superadmin/contract";
import { isApiUnavailable } from "@/lib/superadmin/api";
import { cn } from "@/lib/utils";

type PlanFeeMonth = { month: string; amount: number };

type RecentTenant = {
  id: string;
  status: string;
  created_at: string;
  store_name?: string | null;
  data?: { store_name?: string | null } | null;
  domains?: Array<{ domain?: string | null }> | null;
  users?: Array<{ name?: string | null; email?: string | null }> | null;
  active_subscription?: { plan?: { name?: string | null; price?: number } | null } | null;
};

type PlanBreakdownItem = {
  id: number;
  name: string;
  slug: string;
  price: number;
  subscriptions_count?: number | null;
};

type GrowthPoint = {
  date?: string | null;
  period?: string | null;
  label?: string | null;
  month?: string | null;
  new_tenants?: number | null;
  tenants?: number | null;
  revenue?: number | null;
  amount?: number | null;
};

type DashboardAlert = {
  id?: string | number;
  type?: string | null;
  count?: number | null;
  severity?: string | null;
  level?: string | null;
  message?: string | null;
  title?: string | null;
  href?: string | null;
  link?: string | null;
};

type DashboardMetrics = Record<string, unknown>;

type DashboardData = {
  metrics?: DashboardMetrics;
  recent_tenants?: RecentTenant[];
  plan_breakdown?: PlanBreakdownItem[];
  plan_fees?: { months?: PlanFeeMonth[] } | null;
  period?: { from?: string | null; to?: string | null; timezone?: string | null } | null;
  subscription_status?: Record<string, number | null> | null;
  growth?: GrowthPoint[] | null;
  alerts?: DashboardAlert[] | null;
  support?: { open_tickets?: number | null; list_filter?: Record<string, string> } | null;
  commerce?: {
    available?: boolean;
    partial?: boolean;
    orders?: number | null;
    gmv?: number | null;
    aov?: number | null;
    note?: string | null;
  } | null;
  saas_revenue?: {
    collected_net_in_period?: number | null;
    paid_invoices?: number | null;
    environment?: string | null;
    note?: string | null;
  } | null;
  data_quality?: { partial_sources?: string[] | null; tenant_status_vs_subscription?: string | null } | null;
  updated_at?: string | null;
  time_range?: { from?: string | null; to?: string | null } | null;
};

type RangePreset = "30d" | "90d" | "12m" | "custom" | "all";

const RANGE_OPTIONS: ReadonlyArray<{ value: RangePreset; label: string }> = [
  { value: "30d", label: "30 ngày gần nhất" },
  { value: "90d", label: "90 ngày gần nhất" },
  { value: "12m", label: "12 tháng gần nhất" },
  { value: "custom", label: "Khoảng tùy chọn" },
  { value: "all", label: "Toàn bộ thời gian" },
];

const compactFee = new Intl.NumberFormat("vi-VN", { notation: "compact", maximumFractionDigits: 1 });
const numberFmt = new Intl.NumberFormat("vi-VN");

const monthLabel = (month: string) => `${month.slice(5, 7)}/${month.slice(0, 4)}`;

const toIsoDate = (date: Date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const rangeParams = (preset: RangePreset, customFrom: string, customTo: string) => {
  if (preset === "all") return {} as Record<string, string>;
  if (preset === "custom") {
    const params: Record<string, string> = {};
    if (customFrom) params.from = customFrom;
    if (customTo) params.to = customTo;
    return params;
  }
  const today = new Date();
  const start = new Date(today);
  if (preset === "30d") start.setDate(today.getDate() - 30);
  else if (preset === "90d") start.setDate(today.getDate() - 90);
  else start.setMonth(today.getMonth() - 12);
  return { from: toIsoDate(start), to: toIsoDate(today) };
};

const readNumber = (source: Record<string, unknown> | undefined, ...keys: string[]): number | null => {
  if (!source) return null;
  for (const key of keys) {
    const value = source[key];
    if (typeof value === "number" && Number.isFinite(value)) return value;
    if (typeof value === "string" && value.trim() !== "" && Number.isFinite(Number(value))) {
      return Number(value);
    }
  }
  return null;
};

function PlanFees({ months, endpoint }: { months: PlanFeeMonth[]; endpoint: string }) {
  const current = months.at(-1);
  if (months.length === 0 || !current) {
    return (
      <Panel title="Phí gói ghi nhận theo tháng (mô phỏng)">
        <Notice tone="muted">Chưa có dữ liệu phí gói từ API ({endpoint}).</Notice>
      </Panel>
    );
  }

  const amounts = months.map(({ amount }) => amount);
  const min = Math.min(0, ...amounts);
  const max = Math.max(min === 0 ? 1 : 0, ...amounts);
  const range = max - min || 1;
  const zero = (max / range) * 100;

  return (
    <Panel
      title="Phí gói ghi nhận trong tháng (mô phỏng)"
      description={`${monthLabel(current.month)} · VND · sáu tháng gần nhất`}
      actions={
        <Link href="/superadmin/invoices" className={cn(SA_LINK, SA_FOCUS)}>
          Xem hóa đơn nền tảng
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      }
    >
      <p className="text-3xl font-semibold tabular-nums tracking-tight">{formatMoney(current.amount)}</p>
      <figure className="mt-4" aria-label="Biểu đồ phí gói theo tháng">
        <ul role="list" className="grid grid-cols-6 gap-x-1 sm:gap-x-3">
          {months.map(({ month, amount }) => {
            const top = ((max - Math.max(amount, 0)) / range) * 100;
            const height = (Math.abs(amount) / range) * 100;
            return (
              <li key={month} className="min-w-0 text-center">
                <div aria-hidden="true" className="relative h-24 sm:h-32">
                  <span
                    className="absolute inset-x-0 border-t border-dashed border-[var(--sa-border)]"
                    style={{ top: `${zero}%` }}
                  />
                  {amount !== 0 ? (
                    <span
                      className="absolute inset-x-[18%] rounded-sm bg-[var(--sa-accent)]"
                      style={{ top: `${top}%`, height: `${height}%` }}
                    />
                  ) : null}
                </div>
                <span aria-hidden="true" className="mt-2 block break-words text-xs font-semibold tabular-nums">
                  {compactFee.format(amount)}
                </span>
                <span aria-hidden="true" className={cn("mt-0.5 block text-[10px] tabular-nums sm:text-xs", SA_MUTED)}>
                  {monthLabel(month)}
                </span>
                <span className="sr-only">
                  {monthLabel(month)}: {formatMoney(amount)}
                </span>
              </li>
            );
          })}
        </ul>
      </figure>
      <p className={cn("mt-3 text-xs leading-5", SA_MUTED)}>
        Mọi khoản trong biểu đồ đều là giao dịch mô phỏng (sandbox), không phải doanh thu thật. Chỉ mở thu tiền thật sau khi chốt giá, chu kỳ, nhà cung cấp, gia hạn, hoàn tiền và quá hạn.
      </p>
    </Panel>
  );
}

function GrowthPanel({
  growth,
  endpoint,
}: {
  growth: GrowthPoint[] | null | undefined;
  endpoint: string;
}) {
  if (!growth || growth.length === 0) {
    return (
      <Panel title="Tăng trưởng cửa hàng" description="Số phát sinh trong kỳ theo nguồn API">
        <Notice tone="muted">
          Chưa có dữ liệu tăng trưởng tại {endpoint}. API dashboard hiện chưa trả `growth`.
        </Notice>
      </Panel>
    );
  }

  const max = Math.max(1, ...growth.map((point) => Number(point.new_tenants ?? point.tenants ?? 0)));

  return (
    <Panel title="Tăng trưởng cửa hàng" description="Số cửa hàng mới theo ngày trong kỳ">
      <ul role="list" className="space-y-3">
        {growth.map((point, index) => {
          const label =
            point.label?.trim() ||
            point.month?.trim() ||
            point.period?.trim() ||
            (point.date ? new Date(point.date).toLocaleDateString("vi-VN") : "") ||
            `Kỳ ${index + 1}`;
          const value = Number(point.new_tenants ?? point.tenants ?? 0);
          const width = max > 0 ? Math.round((value / max) * 100) : 0;
          return (
            <li key={`${label}-${index}`} className="space-y-1">
              <div className="flex items-baseline justify-between gap-2 text-sm">
                <span className="truncate">{label}</span>
                <span className="shrink-0 tabular-nums font-semibold">{numberFmt.format(value)}</span>
              </div>
              <div aria-hidden="true" className="h-1.5 overflow-hidden rounded-full bg-[var(--sa-panel-raised)]">
                <div className="h-full rounded-full bg-[var(--sa-accent)]" style={{ width: `${width}%` }} />
              </div>
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}

export default function SuperAdminDashboardPage() {
  const access = useSuperAdminAccess();
  const [preset, setPreset] = useState<RangePreset>("30d");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");

  const params: Record<string, string> = useMemo(
    () => ({ extended: "1", ...rangeParams(preset, customFrom, customTo) }),
    [preset, customFrom, customTo],
  );

  const dashboardQuery = useQuery({
    queryKey: ["superadmin", "dashboard", params],
    queryFn: async () => {
      const response = await api.get("/superadmin/dashboard", { params });
      return {
        data: unwrapData<DashboardData | null>(response.data) ?? null,
        meta: unwrapMeta(response.data),
      };
    },
    enabled: access.can(PERMISSIONS.dashboardView),
  });

  if (!access.can(PERMISSIONS.dashboardView)) {
    return (
      <div className="space-y-4">
        <PageHeader title="Tổng quan nền tảng" />
        <AccessDeniedBlock message="Bạn không có quyền xem tổng quan nền tảng (dashboard.view)." />
      </div>
    );
  }

  const data = dashboardQuery.data?.data ?? null;
  const meta = dashboardQuery.data?.meta ?? {};
  const loading = dashboardQuery.isLoading;
  const metrics = data?.metrics;
  const recent = data?.recent_tenants ?? [];
  const plans = data?.plan_breakdown ?? [];
  const months = data?.plan_fees?.months ?? [];
  const period = data?.period ?? null;
  const range = period ?? data?.time_range ?? (meta.time_range as DashboardData["time_range"] | undefined) ?? null;
  const updatedAt = data?.updated_at ?? (meta.updated_at as string | undefined) ?? null;
  const subscriptionStatus = data?.subscription_status ?? null;
  const commerce = data?.commerce ?? null;
  const saasRevenue = data?.saas_revenue ?? null;
  const partialSources = data?.data_quality?.partial_sources ?? [];

  const totalTenants = readNumber(metrics, "total_tenants");
  const activeTenants = readNumber(metrics, "active_tenants");
  const suspendedTenants = readNumber(metrics, "suspended_tenants");
  const newTenants = readNumber(metrics, "new_tenants");
  const totalUsers = readNumber(metrics, "total_users");
  const totalSuperAdmins = readNumber(metrics, "total_super_admins");
  const totalPlans = readNumber(metrics, "total_plans");
  const activeSubscriptions = readNumber(metrics, "active_subscriptions");
  const trialCount =
    readNumber(metrics, "trialing_tenants", "trialing_subscriptions", "trial_tenants") ??
    (subscriptionStatus?.trialing ?? null);
  const expiredCount =
    readNumber(metrics, "expired_tenants", "expired_subscriptions") ??
    (subscriptionStatus?.expired ?? null);
  const totalOrders =
    readNumber(metrics, "total_orders", "orders_count") ??
    (commerce?.available ? (commerce.orders ?? null) : null);
  const gmv = readNumber(metrics, "gmv") ?? (commerce?.available ? (commerce.gmv ?? null) : null);
  const revenue =
    readNumber(metrics, "platform_revenue", "net_revenue", "revenue") ??
    saasRevenue?.collected_net_in_period ??
    null;
  const mrr = readNumber(metrics, "mrr");
  const arr = readNumber(metrics, "arr");
  const openTickets =
    readNumber(metrics, "open_tickets", "open_support_tickets") ?? (data?.support?.open_tickets ?? null);
  const statusTotal = (activeTenants ?? 0) + (suspendedTenants ?? 0);
  const activeShare = statusTotal > 0 ? ((activeTenants ?? 0) / statusTotal) * 100 : 0;
  const maxPlan = Math.max(1, ...plans.map((plan) => plan.subscriptions_count ?? 0));
  const alerts = data?.alerts ?? [];

  const rangeLabel =
    range?.from || range?.to
      ? `${range?.from ?? "…"} → ${range?.to ?? "…"}${period?.timezone ? ` (${period.timezone})` : ""}`
      : preset === "all"
        ? "Toàn bộ thời gian"
        : params.from || params.to
          ? `${params.from ?? "…"} → ${params.to ?? "…"}`
          : "Chưa xác định";

  const alertSummary = (alert: DashboardAlert): { title: string; text: string; href: string | null; tone: "warning" | "danger" } => {
    const count = typeof alert.count === "number" ? alert.count : null;
    switch (alert.type) {
      case "expired_subscriptions":
        return {
          title: "Đăng ký đã hết hạn",
          text: `${count ?? 0} cửa hàng có đăng ký hết hạn cần đối chiếu danh sách đăng ký.`,
          href: "/superadmin/subscriptions?filter=expired",
          tone: "warning",
        };
      case "suspended_tenants":
        return {
          title: "Cửa hàng đang tạm khóa",
          text: `${count ?? 0} cửa hàng đang bị tạm khóa.`,
          href: "/superadmin/tenants?status=suspended",
          tone: "warning",
        };
      case "open_support_tickets":
        return {
          title: "Yêu cầu hỗ trợ đang mở",
          text: `${count ?? 0} ticket đang mở/chờ xử lý.`,
          href: "/superadmin/support-tickets?status=open",
          tone: count && count > 5 ? "danger" : "warning",
        };
      case "open_system_alerts":
        return {
          title: "Cảnh báo hệ thống đang mở",
          text: `${count ?? 0} cảnh báo hạ tầng chưa được xử lý.`,
          href: "/superadmin/system-health",
          tone: "danger",
        };
      default: {
        const text = alert.message?.trim() || alert.title?.trim() || "Cảnh báo chưa có mô tả.";
        return {
          title: alert.title?.trim() || "Cảnh báo",
          text,
          href: alert.href?.trim() || alert.link?.trim() || null,
          tone: "warning",
        };
      }
    }
  };

  const SUB_STATE_LABELS: Record<string, string> = {
    active_paid: "Đang hiệu lực (trả phí)",
    active_free: "Đang hiệu lực (miễn phí)",
    trialing: "Dùng thử",
    expired: "Hết hạn",
    cancelled: "Đã hủy",
    none: "Chưa gán gói",
  };

  return (
    <div className="space-y-4 sm:space-y-6">
      <PageHeader
        eyebrow="Super Admin"
        title="Tổng quan nền tảng"
        description="Giám sát cửa hàng, tài khoản, gói dịch vụ và cảnh báo vận hành. Trạng thái cửa hàng tách biệt với trạng thái đăng ký."
        actions={
          <button
            type="button"
            onClick={() => void dashboardQuery.refetch()}
            disabled={dashboardQuery.isFetching}
            className={cn(SA_BTN, SA_FOCUS)}
          >
            <RefreshCw
              aria-hidden="true"
              className={cn("h-4 w-4", dashboardQuery.isFetching && "motion-safe:animate-spin")}
            />
            {dashboardQuery.isFetching ? "Đang làm mới" : "Làm mới"}
          </button>
        }
      />

      <Panel title="Bộ lọc thời gian" description={`Khoảng dữ liệu: ${rangeLabel}`}>
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end">
          <div className="sm:w-56">
            <label htmlFor="dashboard-range" className="mb-1 block text-xs font-semibold uppercase tracking-wide text-[var(--sa-muted)]">
              Khoảng thời gian
            </label>
            <select
              id="dashboard-range"
              value={preset}
              onChange={(event) => setPreset(event.target.value as RangePreset)}
              className={cn(SA_SELECT, SA_FOCUS)}
            >
              {RANGE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
          {preset === "custom" ? (
            <>
              <div className="sm:w-44">
                <label htmlFor="dashboard-from" className="mb-1 block text-xs font-semibold uppercase tracking-wide text-[var(--sa-muted)]">
                  Từ ngày
                </label>
                <input
                  id="dashboard-from"
                  type="date"
                  value={customFrom}
                  onChange={(event) => setCustomFrom(event.target.value)}
                  className={cn(SA_SELECT, SA_FOCUS)}
                />
              </div>
              <div className="sm:w-44">
                <label htmlFor="dashboard-to" className="mb-1 block text-xs font-semibold uppercase tracking-wide text-[var(--sa-muted)]">
                  Đến ngày
                </label>
                <input
                  id="dashboard-to"
                  type="date"
                  value={customTo}
                  onChange={(event) => setCustomTo(event.target.value)}
                  className={cn(SA_SELECT, SA_FOCUS)}
                />
              </div>
            </>
          ) : null}
          {updatedAt ? (
            <p className={cn("text-xs sm:ml-auto", SA_MUTED)}>
              Cập nhật: {new Date(updatedAt).toLocaleString("vi-VN")}
            </p>
          ) : null}
        </div>
        {preset === "custom" && !customFrom && !customTo ? (
          <p className={cn("mt-2 text-xs", SA_MUTED)}>
            Chọn ít nhất một mốc ngày để lọc; nếu để trống API sẽ trả theo mặc định.
          </p>
        ) : null}
      </Panel>

      {loading ? (
        <LoadingBlock label="Đang tải dữ liệu tổng quan…" />
      ) : dashboardQuery.isError ? (
        isApiUnavailable(dashboardQuery.error) ? (
          <ApiUnavailableBlock endpoint="GET /superadmin/dashboard" onRetry={() => void dashboardQuery.refetch()} retrying={dashboardQuery.isFetching} />
        ) : (
          <ErrorBlock
            error={dashboardQuery.error}
            title="Không tải được tổng quan"
            onRetry={() => void dashboardQuery.refetch()}
            retrying={dashboardQuery.isFetching}
          />
        )
      ) : !data ? (
        <EmptyBlock>Chưa có dữ liệu tổng quan.</EmptyBlock>
      ) : (
        <>
          {partialSources.length > 0 ? (
            <Notice tone="warning" title="Dữ liệu một phần">
              Nguồn chưa đầy đủ: {partialSources.join(", ")}.
            </Notice>
          ) : null}
          <section aria-label="Chỉ số cửa hàng" className="space-y-3">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-[var(--sa-muted)]">
              Cửa hàng đã cấp
            </h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <KpiCard
                label="Tổng cửa hàng"
                value={totalTenants === null ? undefined : numberFmt.format(totalTenants)}
                unavailable={totalTenants === null}
                hint="Không tính tenant dự phòng trong pool"
                href="/superadmin/tenants"
                icon={Store}
              />
              <KpiCard
                label="Đang hoạt động"
                value={activeTenants === null ? undefined : numberFmt.format(activeTenants)}
                unavailable={activeTenants === null}
                hint="Trạng thái cửa hàng = active"
                href="/superadmin/tenants?status=active"
                icon={Building2}
              />
              <KpiCard
                label="Tạm khóa"
                value={suspendedTenants === null ? undefined : numberFmt.format(suspendedTenants)}
                unavailable={suspendedTenants === null}
                hint="Trạng thái cửa hàng = suspended"
                href="/superadmin/tenants?status=suspended"
                icon={AlertTriangle}
              />
              <KpiCard
                label="Cửa hàng mới trong kỳ"
                value={newTenants === null ? undefined : numberFmt.format(newTenants)}
                unavailable={newTenants === null}
                hint="Đếm theo lúc cấp cho chủ, loại pool"
                icon={BarChart3}
              />
            </div>
          </section>

          <section aria-label="Chỉ số đăng ký và vận hành" className="space-y-3">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-[var(--sa-muted)]">
              Đăng ký gói, tài khoản và vận hành
            </h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <KpiCard
                label="Tài khoản trung tâm"
                value={totalUsers === null ? undefined : numberFmt.format(totalUsers)}
                unavailable={totalUsers === null}
                hint={totalSuperAdmins === null ? undefined : `Bao gồm ${numberFmt.format(totalSuperAdmins)} quản trị viên nền tảng`}
                href="/superadmin/users"
                icon={Users}
              />
              <KpiCard
                label="Cửa hàng có gói hiệu lực"
                value={activeSubscriptions === null ? undefined : numberFmt.format(activeSubscriptions)}
                unavailable={activeSubscriptions === null}
                hint="Một gói hiệu lực cho mỗi cửa hàng đã cấp"
                href="/superadmin/subscriptions?filter=active"
                icon={CreditCard}
              />
              <KpiCard
                label="Đăng ký dùng thử"
                value={trialCount === null ? undefined : numberFmt.format(trialCount)}
                unavailable={trialCount === null}
                hint="Trạng thái đăng ký, có thể giao với trạng thái cửa hàng"
                href="/superadmin/subscriptions?status=trialing"
              />
              <KpiCard
                label="Đăng ký hết hạn"
                value={expiredCount === null ? undefined : numberFmt.format(expiredCount)}
                unavailable={expiredCount === null}
                hint="Trạng thái đăng ký, không phải trạng thái cửa hàng"
                href="/superadmin/subscriptions?filter=expired"
              />
              <KpiCard
                label="Tổng đơn hàng"
                value={totalOrders === null ? undefined : numberFmt.format(totalOrders)}
                unavailable={totalOrders === null}
                hint={commerce?.partial ? "Chỉ lấy được một phần dữ liệu shop" : "Chỉ hiển thị khi API có nguồn dữ liệu đơn"}
              />
              <KpiCard
                label="GMV"
                value={gmv === null ? undefined : formatMoney(gmv)}
                unavailable={gmv === null}
                hint="GMV không phải doanh thu của Tenantify"
              />
              <KpiCard
                label="Doanh thu nền tảng (sau hoàn)"
                value={revenue === null ? undefined : formatMoney(revenue)}
                unavailable={revenue === null}
                hint="Tách khỏi GMV; chỉ số thật khi có nguồn"
                href="/superadmin/invoices"
                icon={Receipt}
              />
              <KpiCard
                label="MRR"
                value={mrr === null ? undefined : formatMoney(mrr)}
                unavailable={mrr === null}
                hint={arr === null ? "ARR chưa có dữ liệu" : `ARR: ${formatMoney(arr)}`}
              />
              <KpiCard
                label="Yêu cầu hỗ trợ đang mở"
                value={openTickets === null ? undefined : numberFmt.format(openTickets)}
                unavailable={openTickets === null}
                hint="Số ticket chưa đóng"
                href="/superadmin/support-tickets?status=open"
                icon={LifeBuoy}
              />
              <KpiCard
                label="Gói cước đã tạo"
                value={totalPlans === null ? undefined : numberFmt.format(totalPlans)}
                unavailable={totalPlans === null}
                hint="Danh mục gói dịch vụ"
                href="/superadmin/plans"
                icon={CreditCard}
              />
            </div>
            <p className={cn("text-xs", SA_MUTED)}>
              Chỉ số không có trong phản hồi API hiển thị “Chưa có dữ liệu”, không suy đoán từ tổng hóa đơn.
            </p>
          </section>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3 lg:gap-6">
            <div className="lg:col-span-2">
              <PlanFees months={months} endpoint="GET /superadmin/dashboard" />
            </div>
            <Panel title="Cảnh báo vận hành" description="Nguồn: API dashboard">
              {alerts.length > 0 ? (
                <ul role="list" className="space-y-2">
                  {alerts.map((alert, index) => {
                    const summary = alertSummary(alert);
                    return (
                      <li key={alert.id ?? `${alert.type ?? index}-${index}`}>
                        <Notice tone={summary.tone} title={summary.title}>
                          {summary.text}
                          {summary.href ? (
                            <Link href={summary.href} className={cn("ml-1 inline-flex underline", SA_FOCUS)}>
                              Xem chi tiết
                            </Link>
                          ) : null}
                        </Notice>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <Notice tone="muted">Chưa có nguồn cảnh báo vận hành (API dashboard chưa trả `alerts`).</Notice>
              )}
            </Panel>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3 lg:gap-6">
            <div className="lg:col-span-2">
              <GrowthPanel growth={data.growth} endpoint="GET /superadmin/dashboard" />
            </div>
            <Panel title="Trạng thái cửa hàng" description="Hoạt động / tạm khóa">
              {statusTotal > 0 ? (
                <>
                  <div aria-hidden="true" className="mt-1 flex h-3 w-full overflow-hidden rounded-full bg-[var(--sa-panel-raised)]">
                    <div className="h-full bg-[var(--sa-accent)]" style={{ width: `${activeShare}%` }} />
                    <div className="h-full bg-[var(--sa-danger)]" style={{ width: `${100 - activeShare}%` }} />
                  </div>
                  <dl className="mt-3 grid grid-cols-2 gap-2">
                    <div className="rounded-lg bg-[var(--sa-panel-raised)] px-3 py-2">
                      <dt className={cn("text-xs", SA_MUTED)}>Hoạt động</dt>
                      <dd className="mt-0.5 text-lg font-semibold tabular-nums">{numberFmt.format(activeTenants ?? 0)}</dd>
                    </div>
                    <div className="rounded-lg bg-[var(--sa-panel-raised)] px-3 py-2">
                      <dt className={cn("text-xs", SA_MUTED)}>Tạm khóa</dt>
                      <dd className="mt-0.5 text-lg font-semibold tabular-nums">{numberFmt.format(suspendedTenants ?? 0)}</dd>
                    </div>
                  </dl>
                </>
              ) : (
                <Notice tone="muted">Chưa có dữ liệu trạng thái cửa hàng.</Notice>
              )}
              <p className={cn("mt-3 text-xs leading-5", SA_MUTED)}>
                Dùng thử và hết hạn là trạng thái đăng ký, có thể giao với trạng thái cửa hàng.
              </p>
            </Panel>
          </div>

          <Panel
            title="Trạng thái đăng ký gói theo kỳ"
            description="Tách biệt trạng thái shop (active/suspended); một shop có thể dùng thử hoặc hết hạn."
          >
            {subscriptionStatus && Object.keys(subscriptionStatus).length > 0 ? (
              <dl className="grid gap-2 sm:grid-cols-3 lg:grid-cols-6">
                {Object.entries(subscriptionStatus).map(([key, value]) => (
                  <div key={key} className="rounded-lg bg-[var(--sa-panel-raised)] px-3 py-2">
                    <dt className={cn("text-xs", SA_MUTED)}>{SUB_STATE_LABELS[key] ?? key}</dt>
                    <dd className="mt-0.5 text-lg font-semibold tabular-nums">
                      {value === null || value === undefined ? "Chưa có dữ liệu" : numberFmt.format(value)}
                    </dd>
                  </div>
                ))}
              </dl>
            ) : (
              <Notice tone="muted">Chưa có dữ liệu trạng thái đăng ký gói (API cần `extended=1` và khoảng ngày hợp lệ).</Notice>
            )}
            {data.data_quality?.tenant_status_vs_subscription ? (
              <p className={cn("mt-3 text-xs", SA_MUTED)}>{data.data_quality.tenant_status_vs_subscription}</p>
            ) : null}
          </Panel>

          <section className="grid grid-cols-1 gap-4 lg:grid-cols-3 lg:gap-6">
            <div className={cn(SA_PANEL, "p-4 sm:p-5 lg:col-span-2")}>
              <div className="mb-4 flex items-center justify-between gap-3">
                <h2 className="text-base font-semibold">Cửa hàng mới</h2>
                <Link href="/superadmin/tenants" className={cn(SA_LINK, SA_FOCUS)}>
                  Xem tất cả
                  <ArrowRight aria-hidden="true" className="h-4 w-4" />
                </Link>
              </div>
              {recent.length > 0 ? (
                <TableShell label="Bảng cửa hàng mới">
                  <table className="w-full min-w-[680px] border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b border-[var(--sa-border)]">
                        <th scope="col" className={SA_TH}>Cửa hàng</th>
                        <th scope="col" className={SA_TH}>Domain</th>
                        <th scope="col" className={SA_TH}>Gói cước</th>
                        <th scope="col" className={SA_TH}>Ngày tạo</th>
                        <th scope="col" className={cn(SA_TH, "text-right")}>Trạng thái</th>
                      </tr>
                    </thead>
                    <tbody>
                      {recent.map((tenant) => {
                        const storeName = tenant.store_name?.trim() || tenant.data?.store_name?.trim();
                        const label = storeName || tenant.domains?.[0]?.domain?.trim() || tenant.id;
                        return (
                          <tr key={tenant.id} className="border-b border-[var(--sa-border)] last:border-0">
                            <td className={SA_TD}>
                              <Link
                                href={`/superadmin/tenants/${encodeURIComponent(tenant.id)}`}
                                title={label}
                                className={cn("block max-w-[220px] truncate font-medium text-[var(--sa-accent)] hover:underline", SA_FOCUS)}
                              >
                                {label}
                              </Link>
                              {tenant.users?.[0] ? (
                                <span className={cn("mt-0.5 block max-w-[220px] truncate text-xs", SA_MUTED)}>
                                  {tenant.users[0].name || tenant.users[0].email}
                                </span>
                              ) : null}
                            </td>
                            <td className={cn(SA_TD, SA_MUTED)}>
                              <span className="block max-w-[180px] truncate">
                                {tenant.domains?.[0]?.domain || "Chưa gắn domain"}
                              </span>
                            </td>
                            <td className={SA_TD}>{tenant.active_subscription?.plan?.name || "Chưa gán"}</td>
                            <td className={cn(SA_TD, SA_MUTED)}>
                              {tenant.created_at ? new Date(tenant.created_at).toLocaleDateString("vi-VN") : "—"}
                            </td>
                            <td className={cn(SA_TD, "text-right")}>
                              <StatusBadge status={tenant.status} />
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </TableShell>
              ) : (
                <EmptyBlock>Chưa có cửa hàng nào.</EmptyBlock>
              )}
            </div>

            <div className={cn(SA_PANEL, "p-4 sm:p-5")}>
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-base font-semibold">Phân bố gói cước</h2>
                <Link href="/superadmin/plans" className={cn(SA_LINK, SA_FOCUS)}>
                  Quản lý
                  <ArrowRight aria-hidden="true" className="h-4 w-4" />
                </Link>
              </div>
              {plans.length > 0 ? (
                <ul className="mt-4 space-y-3">
                  {plans.map((plan) => {
                    const count = plan.subscriptions_count ?? 0;
                    return (
                      <li key={plan.id} className="space-y-1.5">
                        <div className="flex items-baseline justify-between gap-2">
                          <Link
                            href={`/superadmin/subscriptions?plan_id=${plan.id}`}
                            className={cn("truncate text-sm font-medium text-[var(--sa-text)] hover:underline", SA_FOCUS)}
                          >
                            {plan.name}
                          </Link>
                          <span className={cn("shrink-0 text-sm tabular-nums", SA_MUTED)}>
                            <span className="font-semibold text-[var(--sa-text)]">{numberFmt.format(count)}</span> cửa hàng
                          </span>
                        </div>
                        <div aria-hidden="true" className="h-1.5 overflow-hidden rounded-full bg-[var(--sa-panel-raised)]">
                          <div
                            className="h-full rounded-full bg-[var(--sa-accent)]"
                            style={{ width: `${Math.round((count / maxPlan) * 100)}%` }}
                          />
                        </div>
                        <p className={cn("text-xs", SA_MUTED)}>{formatMoney(plan.price)} / tháng</p>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <EmptyBlock>Chưa có gói cước nào.</EmptyBlock>
              )}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
