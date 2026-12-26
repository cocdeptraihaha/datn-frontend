"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { BarChart3, Download, RefreshCw } from "lucide-react";
import api from "@/lib/api";
import { unwrapData } from "@/lib/apiEnvelope";
import { isApiUnavailable } from "@/lib/superadmin/api";
import { PERMISSIONS } from "@/lib/superadmin/contract";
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
  RetryButton,
  SA_BTN,
  SA_BTN_SECONDARY,
  SA_FOCUS,
  SA_LABEL,
  SA_MUTED,
  SA_SELECT,
} from "@/components/superadmin/ui";
import { cn } from "@/lib/utils";
import { DatePicker } from "@/components/ui/date-picker";
import { DateRangePresets } from "@/components/ui/date-range-presets";
import { formatVnDateTime } from "@/lib/date-utils";
import { useDateRangeFilter } from "@/hooks/use-date-range-filter";
import {
  ANALYTICS_RANGE_OPTIONS,
  ANALYTICS_STATE_LABELS,
  analyticsRangeParams,
  moneyText,
  numberText,
  percentText,
  type AnalyticsPayload,
  type AnalyticsRangePreset,
} from "./types";
import { exportTenantsCsv } from "./export-tenants";

export default function AnalyticsPage() {
  const access = useSuperAdminAccess();
  const canView = access.can(PERMISSIONS.analyticsView);
  const canExport = access.can(PERMISSIONS.analyticsExport);

  const [preset, setPreset] = useState<AnalyticsRangePreset>("30d");
  const {
    from: customFrom,
    to: customTo,
    setFrom: setCustomFrom,
    setTo: setCustomTo,
    setRange: setCustomRange,
    hasExplicitUrlRange,
  } = useDateRangeFilter();
  const [exportBusy, setExportBusy] = useState(false);
  const [exportMessage, setExportMessage] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const presetTouchedRef = useRef(false);

  useEffect(() => {
    if (hasExplicitUrlRange && !presetTouchedRef.current) setPreset("custom");
  }, [hasExplicitUrlRange]);

  const handlePresetChange = (next: AnalyticsRangePreset) => {
    presetTouchedRef.current = true;
    setPreset(next);
  };

  const params = useMemo(() => analyticsRangeParams(preset, customFrom, customTo), [preset, customFrom, customTo]);

  const query = useQuery({
    queryKey: ["superadmin", "analytics", params],
    queryFn: async () =>
      unwrapData<AnalyticsPayload | null>((await api.get("/superadmin/analytics", { params })).data) ?? null,
    enabled: canView,
  });

  if (!canView) {
    return (
      <div className="space-y-4">
        <PageHeader eyebrow="Tổng quan" title="Phân tích" />
        <AccessDeniedBlock message="Bạn không có quyền xem phân tích (platform.view)." />
      </div>
    );
  }

  const data = query.data ?? null;
  const kpis = data?.kpis ?? {};
  const tenants = kpis.tenants;
  const users = kpis.users;
  const subscriptions = kpis.subscriptions;
  const retention = kpis.retention;
  const trialToPaid = kpis.trial_to_paid;
  const saasRevenue = kpis.saas_revenue;
  const support = kpis.support;
  const commerce = kpis.commerce;
  const partialSources = data?.partial_sources ?? [];
  const planDistribution = Object.entries(subscriptions?.plan_distribution ?? {});
  const maxPlanCount = Math.max(1, ...planDistribution.map(([, count]) => count));

  const exportTenants = async () => {
    if (exportBusy || !canExport) return;
    await exportTenantsCsv(params, {
      setBusy: setExportBusy,
      setError: setExportError,
      setMessage: setExportMessage,
    });
  };

  return (
    <div className="space-y-4 sm:space-y-6">
      <PageHeader
        eyebrow="Tổng quan"
        title="Phân tích & báo cáo"
        description="Tăng trưởng, doanh thu SaaS, churn/retention, trial-to-paid, commerce và hỗ trợ theo khoảng thời gian. GMV không phải doanh thu Tenantify; mẫu số 0 báo chưa xác định."
        actions={
          <>
            <button
              type="button"
              onClick={() => void exportTenants()}
              disabled={!canExport || exportBusy}
              title={!canExport ? "Bạn không có quyền xuất danh sách tenant (tenants.view)" : undefined}
              className={cn(SA_BTN, SA_FOCUS)}
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              {exportBusy ? "Đang xuất…" : "Xuất danh sách cửa hàng"}
            </button>
            <button type="button" onClick={() => void query.refetch()} disabled={query.isFetching} className={cn(SA_BTN_SECONDARY, SA_FOCUS)}>
              <RefreshCw className={cn("h-4 w-4", query.isFetching && "motion-safe:animate-spin")} aria-hidden="true" /> Làm mới
            </button>
          </>
        }
      />

      <Panel title="Bộ lọc thời gian">
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end">
          <div className="sm:w-56">
            <label htmlFor="analytics-range" className={SA_LABEL}>Khoảng thời gian</label>
            <select id="analytics-range" value={preset} onChange={(event) => handlePresetChange(event.target.value as AnalyticsRangePreset)} className={cn(SA_SELECT, "mt-1.5", SA_FOCUS)}>
              {ANALYTICS_RANGE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </select>
          </div>
          {preset === "custom" ? (
            <>
              <div className="sm:w-44">
                <label htmlFor="analytics-from" className={SA_LABEL}>Từ ngày</label>
                <DatePicker
                  id="analytics-from"
                  mode="date"
                  tone="superadmin"
                  value={customFrom}
                  onChange={setCustomFrom}
                  errorId="analytics-from-error"
                  className="mt-1.5"
                />
              </div>
              <div className="sm:w-44">
                <label htmlFor="analytics-to" className={SA_LABEL}>Đến ngày</label>
                <DatePicker
                  id="analytics-to"
                  mode="date"
                  tone="superadmin"
                  value={customTo}
                  onChange={setCustomTo}
                  errorId="analytics-to-error"
                  className="mt-1.5"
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
          {data?.period ? (
            <p className={cn("text-xs sm:ml-auto", SA_MUTED)}>
              {data.period.all_time ? "Toàn bộ thời gian: " : "Kỳ: "}{data.period.from} → {data.period.to} ({data.period.timezone || "Asia/Ho_Chi_Minh"})
              {data.period.generated_at ? ` · Tạo lúc: ${formatVnDateTime(data.period.generated_at)}` : ""}
              {data.period.currency ? ` · ${data.period.currency}` : ""}
            </p>
          ) : null}
        </div>
        {partialSources.length > 0 ? (
          <div className="mt-3">
            <Notice tone="warning" title="Nguồn dữ liệu một phần">
              {partialSources.join(", ")}. Các chỉ số liên quan có thể chưa đầy đủ hoặc chưa xác định.
            </Notice>
          </div>
        ) : null}
      </Panel>

      {exportError ? <Notice tone="danger" role="alert">{exportError}</Notice> : null}
      {exportMessage ? <Notice tone="info" role="status">{exportMessage}</Notice> : null}

      {query.isLoading ? (
        <LoadingBlock label="Đang tải phân tích…" />
      ) : query.isError ? (
        <div className="space-y-3">
          {isApiUnavailable(query.error) ? (
            <ApiUnavailableBlock endpoint="GET /superadmin/analytics" onRetry={() => void query.refetch()} retrying={query.isFetching} />
          ) : (
            <ErrorBlock error={query.error} title="Không tải được phân tích" onRetry={() => void query.refetch()} retrying={query.isFetching} />
          )}
          <RetryButton onClick={() => void query.refetch()} busy={query.isFetching} />
        </div>
      ) : !data ? (
        <EmptyBlock>Chưa có dữ liệu phân tích.</EmptyBlock>
      ) : (
        <>
          <section aria-label="Cửa hàng và tài khoản" className="space-y-3">
            <h2 className={cn("text-sm font-semibold uppercase tracking-wider", SA_MUTED)}>Cửa hàng & tài khoản</h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <KpiCard label="Tổng cửa hàng" value={numberText(tenants?.total)} unavailable={tenants?.total === null || tenants?.total === undefined} />
              <KpiCard label="Cửa hàng mới trong kỳ" value={numberText(tenants?.new_in_period)} unavailable={tenants?.new_in_period === null || tenants?.new_in_period === undefined} />
              <KpiCard label="Cửa hàng đang hoạt động" value={numberText(tenants?.active)} unavailable={tenants?.active === null || tenants?.active === undefined} />
              <KpiCard label="Cửa hàng tạm khóa" value={numberText(tenants?.suspended)} unavailable={tenants?.suspended === null || tenants?.suspended === undefined} />
              <KpiCard label="Tài khoản trung tâm" value={numberText(users?.total_central_accounts)} unavailable={users?.total_central_accounts === null || users?.total_central_accounts === undefined} />
              <KpiCard label="Tài khoản mới trong kỳ" value={numberText(users?.new_in_period)} unavailable={users?.new_in_period === null || users?.new_in_period === undefined} />
              <KpiCard label="Shop trả phí hiệu lực" value={numberText(subscriptions?.paid_shops)} unavailable={subscriptions?.paid_shops === null || subscriptions?.paid_shops === undefined} />
              <KpiCard label="Ticket đang mở" value={numberText(support?.open_tickets)} unavailable={support?.open_tickets === null || support?.open_tickets === undefined} />
            </div>
          </section>

          <section aria-label="Doanh thu và duy trì" className="space-y-3">
            <h2 className={cn("text-sm font-semibold uppercase tracking-wider", SA_MUTED)}>Doanh thu SaaS & duy trì khách hàng</h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <KpiCard label="MRR" value={moneyText(subscriptions?.mrr)} unavailable={subscriptions?.mrr === null || subscriptions?.mrr === undefined} />
              <KpiCard label="ARR" value={moneyText(subscriptions?.arr)} unavailable={subscriptions?.arr === null || subscriptions?.arr === undefined} />
              <KpiCard label="ARPU / shop trả phí" value={moneyText(subscriptions?.arpu_per_paid_shop)} unavailable={subscriptions?.arpu_per_paid_shop === null || subscriptions?.arpu_per_paid_shop === undefined} />
              <KpiCard label="Phí SaaS thu ròng (mô phỏng)" value={moneyText(saasRevenue?.collected_net_in_period)} unavailable={saasRevenue?.collected_net_in_period === null || saasRevenue?.collected_net_in_period === undefined} hint="Sandbox; đã trừ hoàn phí, không phải tiền thật" />
              <KpiCard label="Churn rate" value={percentText(retention?.churn_rate)} unavailable={retention?.churn_rate === null || retention?.churn_rate === undefined} hint={retention?.churn_rate == null ? "Chưa xác định (mẫu số 0 / thiếu nhóm)" : "Cùng nhóm shop trả phí đầu kỳ"} />
              <KpiCard label="Retention rate" value={percentText(retention?.retention_rate)} unavailable={retention?.retention_rate === null || retention?.retention_rate === undefined} hint={retention?.retention_rate == null ? "Chưa xác định (mẫu số 0 / thiếu nhóm)" : `${retention?.retained_shops ?? 0}/${retention?.paid_shops_at_period_start ?? 0} shop còn lại`} />
              <KpiCard label="Trial-to-paid" value={percentText(trialToPaid?.rate)} unavailable={trialToPaid?.rate === null || trialToPaid?.rate === undefined} hint={trialToPaid?.rate == null ? "Chưa xác định (chưa đủ thời gian quan sát)" : `${trialToPaid?.converted ?? 0}/${trialToPaid?.cohort ?? 0} chuyển đổi`} />
              <KpiCard label="Hóa đơn đã trả trong kỳ" value={numberText(saasRevenue?.paid_invoices)} unavailable={saasRevenue?.paid_invoices === null || saasRevenue?.paid_invoices === undefined} hint={saasRevenue?.environment ? `Môi trường: ${saasRevenue.environment}` : undefined} />
            </div>
            {subscriptions?.note ? <p className={cn("text-xs", SA_MUTED)}>{subscriptions.note}</p> : null}
            {saasRevenue?.note ? <p className={cn("text-xs", SA_MUTED)}>{saasRevenue.note}</p> : null}
          </section>

          <div className="grid gap-4 lg:grid-cols-2">
            <Panel title="Phân bố gói hiệu lực" description="Số cửa hàng theo gói đang hiệu lực">
              {planDistribution.length === 0 ? (
                <EmptyBlock>Chưa có dữ liệu phân bố gói.</EmptyBlock>
              ) : (
                <ul className="space-y-3">
                  {planDistribution.map(([planName, count]) => (
                    <li key={planName} className="space-y-1.5">
                      <div className="flex items-baseline justify-between gap-2 text-sm">
                        <span className="truncate">{planName}</span>
                        <span className="shrink-0 tabular-nums font-semibold">{count.toLocaleString("vi-VN")}</span>
                      </div>
                      <div aria-hidden="true" className="h-1.5 overflow-hidden rounded-full bg-[var(--sa-panel-raised)]">
                        <div className="h-full rounded-full bg-[var(--sa-accent)]" style={{ width: `${Math.round((count / maxPlanCount) * 100)}%` }} />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>

            <Panel title="Trạng thái đăng ký theo shop" description="Tách biệt trạng thái cửa hàng (active/suspended)">
              {subscriptions?.states && Object.keys(subscriptions.states).length > 0 ? (
                <dl className="grid gap-2 sm:grid-cols-2">
                  {Object.entries(subscriptions.states).map(([state, count]) => (
                    <div key={state} className="rounded-lg bg-[var(--sa-panel-raised)] px-3 py-2">
                      <dt className={cn("text-xs", SA_MUTED)}>{ANALYTICS_STATE_LABELS[state] ?? state}</dt>
                      <dd className="mt-0.5 text-lg font-semibold tabular-nums">{Number(count).toLocaleString("vi-VN")}</dd>
                    </div>
                  ))}
                </dl>
              ) : (
                <EmptyBlock>Chưa có dữ liệu trạng thái đăng ký.</EmptyBlock>
              )}
            </Panel>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Panel title="Thương mại điện tử (GMV)" description="Đơn đã chốt confirmed/completed; GMV không phải doanh thu Tenantify">
              {commerce?.available ? (
                <>
                  <dl className="grid gap-2 sm:grid-cols-3">
                    <div className="rounded-lg bg-[var(--sa-panel-raised)] px-3 py-2">
                      <dt className={cn("text-xs", SA_MUTED)}>Tổng đơn</dt>
                      <dd className="mt-0.5 text-lg font-semibold tabular-nums">{numberText(commerce.orders) ?? "—"}</dd>
                    </div>
                    <div className="rounded-lg bg-[var(--sa-panel-raised)] px-3 py-2">
                      <dt className={cn("text-xs", SA_MUTED)}>GMV</dt>
                      <dd className="mt-0.5 text-lg font-semibold tabular-nums">{moneyText(commerce.gmv) ?? "—"}</dd>
                    </div>
                    <div className="rounded-lg bg-[var(--sa-panel-raised)] px-3 py-2">
                      <dt className={cn("text-xs", SA_MUTED)}>AOV</dt>
                      <dd className="mt-0.5 text-lg font-semibold tabular-nums">{moneyText(commerce.aov) ?? "—"}</dd>
                    </div>
                  </dl>
                  {commerce.partial ? (
                    <div className="mt-3">
                      <Notice tone="warning">
                        Chỉ lấy được một phần dữ liệu: {commerce.tenants_measured ?? 0} shop đo được, {commerce.tenants_unavailable ?? 0} shop không đọc được.
                      </Notice>
                    </div>
                  ) : null}
                  {commerce.note ? <p className={cn("mt-3 text-xs", SA_MUTED)}>{commerce.note}</p> : null}
                </>
              ) : (
                <Notice tone="muted">{commerce?.note || "Chưa có nguồn dữ liệu đơn hàng từ các shop."}</Notice>
              )}
            </Panel>

            <Panel title="Hỗ trợ khách hàng" description="Ticket đang mở và thời gian xử lý">
              <dl className="grid gap-2 sm:grid-cols-3">
                <div className="rounded-lg bg-[var(--sa-panel-raised)] px-3 py-2">
                  <dt className={cn("text-xs", SA_MUTED)}>Đang mở</dt>
                  <dd className="mt-0.5 text-lg font-semibold tabular-nums">{numberText(support?.open_tickets) ?? "Chưa có dữ liệu"}</dd>
                </div>
                <div className="rounded-lg bg-[var(--sa-panel-raised)] px-3 py-2">
                  <dt className={cn("text-xs", SA_MUTED)}>Đã xử lý trong kỳ</dt>
                  <dd className="mt-0.5 text-lg font-semibold tabular-nums">{numberText(support?.resolved_in_period) ?? "Chưa có dữ liệu"}</dd>
                </div>
                <div className="rounded-lg bg-[var(--sa-panel-raised)] px-3 py-2">
                  <dt className={cn("text-xs", SA_MUTED)}>Thời gian xử lý TB</dt>
                  <dd className="mt-0.5 text-lg font-semibold tabular-nums">
                    {support?.avg_resolution_hours === null || support?.avg_resolution_hours === undefined
                      ? "Chưa có dữ liệu"
                      : `${Number(support.avg_resolution_hours).toLocaleString("vi-VN", { maximumFractionDigits: 1 })} giờ`}
                  </dd>
                </div>
              </dl>
              <p className={cn("mt-3 text-xs", SA_MUTED)}>
                Thời gian xử lý chỉ tính ticket đã giải quyết trong kỳ; chưa có ticket thì báo chưa có dữ liệu.
              </p>
            </Panel>
          </div>

          {retention?.note || trialToPaid?.note ? (
            <Panel title="Ghi chú đo lường" actions={<BarChart3 className="h-4 w-4 text-[var(--sa-accent)]" aria-hidden="true" />}>
              <ul className={cn("list-disc space-y-1 pl-4 text-xs", SA_MUTED)}>
                {retention?.note ? <li>Retention/Churn: {retention.note}</li> : null}
                {trialToPaid?.note ? <li>Trial-to-paid: {trialToPaid.note}</li> : null}
              </ul>
            </Panel>
          ) : null}
        </>
      )}
    </div>
  );
}
