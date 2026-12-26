"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  CreditCard,
  LifeBuoy,
  Receipt,
  RefreshCw,
  Store,
  Users,
} from "lucide-react";
import api from "@/lib/api";
import { unwrapData, unwrapMeta } from "@/lib/apiEnvelope";
import { formatMoney } from "@/lib/format";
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
  SA_MUTED,
  SA_SELECT,
} from "@/components/superadmin/ui";
import { PERMISSIONS } from "@/lib/superadmin/contract";
import { isApiUnavailable } from "@/lib/superadmin/api";
import { cn } from "@/lib/utils";
import { DatePicker } from "@/components/ui/date-picker";
import { DateRangePresets } from "@/components/ui/date-range-presets";
import { formatVnDateTime } from "@/lib/date-utils";
import { useDateRangeFilter } from "@/hooks/use-date-range-filter";
import {
  DASHBOARD_RANGE_OPTIONS,
  dashboardNumberFmt as numberFmt,
  rangeParams,
  readNumber,
  SUB_STATE_LABELS,
  type DashboardData,
  type RangePreset,
} from "./types";
import PlanFeesPanel from "./PlanFeesPanel";
import GrowthPanel from "./GrowthPanel";
import RecentTenantsPanel from "./RecentTenantsPanel";
import AlertsPanel from "./AlertsPanel";
import PlanBreakdownPanel from "./PlanBreakdownPanel";

export default function DashboardPage() {
  const access = useSuperAdminAccess();
  const [preset, setPresetState] = useState<RangePreset>("30d");
  const {
    from: customFrom,
    to: customTo,
    setFrom: setCustomFrom,
    setTo: setCustomTo,
    setRange: setCustomRange,
    hasExplicitUrlRange,
  } = useDateRangeFilter();
  const presetTouchedRef = useRef(false);

  useEffect(() => {
    if (hasExplicitUrlRange && !presetTouchedRef.current) setPresetState("custom");
  }, [hasExplicitUrlRange]);

  const setPreset = (next: RangePreset) => {
    presetTouchedRef.current = true;
    setPresetState(next);
  };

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
  const updatedAt = data?.updated_at ?? (meta.updated_at as string | undefined) ?? (data?.period?.generated_at ?? null);
  const subscriptionStatus = data?.subscription_status ?? null;
  const commerce = data?.commerce ?? null;
  const saasRevenue = data?.saas_revenue ?? null;
  const partialSources = data?.data_quality?.partial_sources ?? [];

  const totalTenants = readNumber(metrics, "total_tenants");
  const activeTenants = readNumber(metrics, "active_tenants");
  const suspendedTenants = readNumber(metrics, "suspended_tenants");
  const newTenants = readNumber(metrics, "new_tenants_in_period", "new_tenants");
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
  // Only display the explicitly identified simulation receipts.
  const sandboxRevenue = saasRevenue?.environment === "sandbox" ? saasRevenue.collected_net_in_period ?? null : null;
  const mrr = readNumber(metrics, "mrr");
  const arr = readNumber(metrics, "arr");
  const openTickets =
    readNumber(metrics, "open_tickets", "open_support_tickets") ?? (data?.support?.open_tickets ?? null);
  const statusTotal = (activeTenants ?? 0) + (suspendedTenants ?? 0);
  const activeShare = statusTotal > 0 ? ((activeTenants ?? 0) / statusTotal) * 100 : 0;
  const hasData = Boolean(data && !loading && !dashboardQuery.isError);
  const countText = (value: number | null) => value === null ? undefined : numberFmt.format(value);
  const allowedHref = (permission: Parameters<typeof access.can>[0], href: string) => access.can(permission) ? href : undefined;

  const rangeLabel =
    period?.all_time
      ? `Toàn bộ thời gian · ${range?.from ?? "…"} → ${range?.to ?? "…"}`
      : range?.from || range?.to
      ? `${range?.from ?? "…"} → ${range?.to ?? "…"}${period?.timezone ? ` (${period.timezone})` : ""}`
      : preset === "all"
        ? "Toàn bộ thời gian"
        : params.from || params.to
          ? `${params.from ?? "…"} → ${params.to ?? "…"}`
          : "Chưa xác định";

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


      {hasData ? (
        <>
          <AlertsPanel alerts={data?.alerts} />
          <section aria-label="Chỉ số hiện tại" className="space-y-2">
            <div>
              <h2 className="text-sm font-semibold">Tình trạng hiện tại</h2>
              <p className={cn("mt-0.5 text-xs", SA_MUTED)}>Số liệu tại thời điểm tải, không phụ thuộc bộ lọc thời gian.</p>
            </div>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-5">
              <KpiCard label="Cửa hàng đã cấp" value={countText(totalTenants)} unavailable={totalTenants === null}
                hint={activeTenants !== null && suspendedTenants !== null ? `${numberFmt.format(activeTenants)} hoạt động · ${numberFmt.format(suspendedTenants)} tạm khóa` : "Không gồm cửa hàng dự phòng"}
                href={allowedHref(PERMISSIONS.tenantsView, "/superadmin/tenants")} icon={Store} />
              <KpiCard label="Gói đang hiệu lực" value={countText(activeSubscriptions)} unavailable={activeSubscriptions === null}
                hint={`Dùng thử: ${countText(trialCount) ?? "—"} · Hết hạn: ${countText(expiredCount) ?? "—"}`}
                href={allowedHref(PERMISSIONS.subscriptionsView, "/superadmin/subscriptions?filter=active")} icon={CreditCard} />
              <KpiCard label="Tài khoản trung tâm" value={countText(totalUsers)} unavailable={totalUsers === null}
                hint={totalSuperAdmins === null ? undefined : `Gồm ${numberFmt.format(totalSuperAdmins)} quản trị viên`}
                href={allowedHref(PERMISSIONS.usersView, "/superadmin/users")} icon={Users} />
              <KpiCard label="Yêu cầu chưa xử lý" value={countText(openTickets)} unavailable={openTickets === null}
                hint="Đang mở hoặc đang chờ" href={allowedHref(PERMISSIONS.ticketsView, "/superadmin/support-tickets")} icon={LifeBuoy} />
              <KpiCard label="Giá trị gói hàng tháng (MRR)" value={mrr === null ? undefined : formatMoney(mrr)} unavailable={mrr === null}
                hint={arr === null ? "Ước tính theo giá gói, không phải thực thu" : `ARR ước tính: ${formatMoney(arr)}`} />
            </div>
          </section>
        </>
      ) : null}

      <Panel className="!p-3 sm:!p-4">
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
              {DASHBOARD_RANGE_OPTIONS.map((option) => (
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
                <DatePicker
                  id="dashboard-from"
                  mode="date"
                  tone="superadmin"
                  value={customFrom}
                  onChange={setCustomFrom}
                  errorId="dashboard-from-error"
                />
              </div>
              <div className="sm:w-44">
                <label htmlFor="dashboard-to" className="mb-1 block text-xs font-semibold uppercase tracking-wide text-[var(--sa-muted)]">
                  Đến ngày
                </label>
                <DatePicker
                  id="dashboard-to"
                  mode="date"
                  tone="superadmin"
                  value={customTo}
                  onChange={setCustomTo}
                  errorId="dashboard-to-error"
                />
              </div>
            </>
          ) : null}
          {preset === "custom" ? (
            <DateRangePresets
              tone="superadmin"
              onSelect={(range) => setCustomRange(range)}
              className="sm:w-full"
            />
          ) : null}
          <div className="min-w-0 flex-1 sm:self-center">
            <p className="text-sm font-semibold">Kết quả theo kỳ</p>
            <p className={cn("mt-1 text-xs", SA_MUTED)}>Khoảng dữ liệu: {rangeLabel}</p>
          </div>
          {updatedAt ? (
            <p className={cn("text-xs sm:ml-auto", SA_MUTED)}>
              Cập nhật: {formatVnDateTime(updatedAt)}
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

          <section aria-label="Chỉ số trong kỳ" className="space-y-2">
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <KpiCard label="Cửa hàng mới trong kỳ" value={countText(newTenants)} unavailable={newTenants === null}
                hint="Theo lúc được cấp cho chủ" />
              <KpiCard label="Đơn hàng trong kỳ" value={countText(totalOrders)} unavailable={totalOrders === null}
                hint={commerce?.partial ? "Dữ liệu shop chưa đầy đủ" : "Theo nguồn tổng hợp đơn hàng"} />
              <KpiCard label="GMV trong kỳ" value={gmv === null ? undefined : formatMoney(gmv)} unavailable={gmv === null}
                hint="Giá trị đơn, không phải doanh thu Tenantify" />
              <KpiCard label="Phí SaaS thu ròng (mô phỏng)" value={sandboxRevenue === null ? undefined : formatMoney(sandboxRevenue)}
                unavailable={sandboxRevenue === null} hint="Sandbox, đã trừ hoàn phí; không phải tiền thật"
                href={allowedHref(PERMISSIONS.invoicesView, "/superadmin/invoices")} icon={Receipt} />
            </div>
            {partialSources.length > 0 ? (
              <Notice tone="warning" title="Một số chỉ số chưa đủ dữ liệu">
                {partialSources.map((source) =>
                  source.startsWith("commerce") ? "Dữ liệu đơn hàng chưa đủ ngày hoặc cửa hàng" :
                  source.startsWith("churn_retention") ? "Chưa đủ mẫu duy trì/rời bỏ" :
                  source.startsWith("trial_to_paid") ? "Chưa đủ mẫu chuyển đổi dùng thử" :
                  "Nguồn tổng hợp chưa đầy đủ",
                ).join("; ")}.
              </Notice>
            ) : null}
          </section>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3 lg:gap-6">
            <div className="lg:col-span-2">
              <GrowthPanel growth={data.growth} granularity={data.growth_granularity} />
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
            title="Trạng thái đăng ký gói hiện tại"
            description="Trạng thái đăng ký độc lập với trạng thái hoạt động hoặc tạm khóa của cửa hàng."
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
              <Notice tone="muted">Chưa có dữ liệu trạng thái đăng ký gói.</Notice>
            )}
          </Panel>

          <section aria-label="Hoạt động gần đây" className="grid grid-cols-1 gap-4 lg:grid-cols-3 lg:gap-6">
            <RecentTenantsPanel recent={recent} canView={access.can(PERMISSIONS.tenantsView)} />
            <PlanBreakdownPanel plans={plans} canView={access.can(PERMISSIONS.plansView)} />
          </section>
          <PlanFeesPanel months={months} endpoint="GET /superadmin/dashboard" canView={access.can(PERMISSIONS.invoicesView)} />
          {totalPlans !== null ? <p className={cn("text-xs", SA_MUTED)}>Số gói cước đã tạo: {numberFmt.format(totalPlans)}</p> : null}
        </>
      )}
    </div>
  );
}
