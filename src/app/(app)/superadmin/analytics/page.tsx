"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { BarChart3, Download, RefreshCw } from "lucide-react";
import api from "@/lib/api";
import { unwrapData } from "@/lib/apiEnvelope";
import { toast } from "sonner";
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
import { formatMoney } from "@/lib/format";
import { cn } from "@/lib/utils";

type AnalyticsPayload = {
  period?: {
    from?: string | null;
    to?: string | null;
    timezone?: string | null;
    currency?: string | null;
    generated_at?: string | null;
  } | null;
  kpis?: {
    tenants?: {
      total?: number | null;
      new_in_period?: number | null;
      active?: number | null;
      suspended?: number | null;
      status_breakdown?: Record<string, number> | null;
    } | null;
    users?: { total_central_accounts?: number | null; new_in_period?: number | null } | null;
    subscriptions?: {
      states?: Record<string, number> | null;
      plan_distribution?: Record<string, number> | null;
      mrr?: number | null;
      arr?: number | null;
      arpu_per_paid_shop?: number | null;
      paid_shops?: number | null;
      note?: string | null;
    } | null;
    retention?: {
      paid_shops_at_period_start?: number | null;
      retained_shops?: number | null;
      churn_rate?: number | null;
      retention_rate?: number | null;
      note?: string | null;
    } | null;
    trial_to_paid?: {
      cohort?: number | null;
      converted?: number | null;
      rate?: number | null;
      note?: string | null;
    } | null;
    saas_revenue?: {
      collected_net_in_period?: number | null;
      paid_invoices?: number | null;
      environment?: string | null;
      note?: string | null;
    } | null;
    support?: {
      open_tickets?: number | null;
      resolved_in_period?: number | null;
      avg_resolution_hours?: number | null;
    } | null;
    commerce?: {
      available?: boolean;
      partial?: boolean;
      tenants_measured?: number | null;
      tenants_unavailable?: number | null;
      orders?: number | null;
      gmv?: number | null;
      aov?: number | null;
      note?: string | null;
    } | null;
  } | null;
  partial_sources?: string[] | null;
};

type RangePreset = "30d" | "90d" | "12m" | "custom" | "all";

const RANGE_OPTIONS: ReadonlyArray<{ value: RangePreset; label: string }> = [
  { value: "30d", label: "30 ngày gần nhất" },
  { value: "90d", label: "90 ngày gần nhất" },
  { value: "12m", label: "12 tháng gần nhất" },
  { value: "custom", label: "Khoảng tùy chọn" },
  { value: "all", label: "Khoảng mặc định (30 ngày)" },
];

const STATE_LABELS: Record<string, string> = {
  active_paid: "Đang hiệu lực (trả phí)",
  active_free: "Đang hiệu lực (miễn phí)",
  trialing: "Dùng thử",
  expired: "Hết hạn",
  cancelled: "Đã hủy",
  none: "Chưa gán gói",
};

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

const percentText = (value?: number | null): string | undefined =>
  value === null || value === undefined
    ? undefined
    : `${(value * 100).toLocaleString("vi-VN", { maximumFractionDigits: 1 })}%`;

const numberText = (value?: number | null): string | undefined =>
  value === null || value === undefined ? undefined : value.toLocaleString("vi-VN");

const moneyText = (value?: number | null): string | undefined =>
  value === null || value === undefined ? undefined : formatMoney(value);

const parseFilename = (disposition: string | undefined): string | null => {
  if (!disposition) return null;
  const match = /filename="?([^";]+)"?/i.exec(disposition);
  return match?.[1] ?? null;
};

export default function SuperAdminAnalyticsPage() {
  const access = useSuperAdminAccess();
  const canView = access.can(PERMISSIONS.analyticsView);
  const canExport = access.can(PERMISSIONS.analyticsExport);

  const [preset, setPreset] = useState<RangePreset>("30d");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");
  const [exportBusy, setExportBusy] = useState(false);
  const [exportMessage, setExportMessage] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);

  const params = useMemo(() => rangeParams(preset, customFrom, customTo), [preset, customFrom, customTo]);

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
    setExportBusy(true);
    setExportError(null);
    setExportMessage(null);
    try {
      const response = await api.get("/superadmin/tenants/export", {
        params: { format: "csv", ...params },
        responseType: "blob",
      });
      const headers = (response.headers ?? {}) as Record<string, string | undefined>;
      const filename = parseFilename(headers["content-disposition"]) || `tenants-${toIsoDate(new Date())}.csv`;
      const partial = (headers["x-export-partial"] || "").toLowerCase() === "true";
      const rowCount = headers["x-export-rows"] ? Number(headers["x-export-rows"]) : null;
      const blob = response.data instanceof Blob ? response.data : new Blob([String(response.data)], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
      const message = partial
        ? `Tệp xuất bị giới hạn một phần${rowCount !== null ? ` (${rowCount.toLocaleString("vi-VN")} dòng)` : ""}; hãy thu hẹp bộ lọc.`
        : `Đã xuất ${rowCount !== null ? `${rowCount.toLocaleString("vi-VN")} dòng` : "danh sách cửa hàng"} (CSV chống formula injection).`;
      setExportMessage(message);
      if (partial) toast.warning(message);
      else toast.success(message);
    } catch (error: unknown) {
      const message = isApiUnavailable(error)
        ? "API xuất danh sách cửa hàng chưa sẵn sàng (GET /superadmin/tenants/export)."
        : "Không xuất được danh sách cửa hàng.";
      console.error("[superadmin/analytics] export error", error);
      setExportError(message);
      toast.error(message);
    } finally {
      setExportBusy(false);
    }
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
            <select id="analytics-range" value={preset} onChange={(event) => setPreset(event.target.value as RangePreset)} className={cn(SA_SELECT, "mt-1.5", SA_FOCUS)}>
              {RANGE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </select>
          </div>
          {preset === "custom" ? (
            <>
              <div className="sm:w-44">
                <label htmlFor="analytics-from" className={SA_LABEL}>Từ ngày</label>
                <input id="analytics-from" type="date" value={customFrom} onChange={(event) => setCustomFrom(event.target.value)} className={cn(SA_SELECT, "mt-1.5", SA_FOCUS)} />
              </div>
              <div className="sm:w-44">
                <label htmlFor="analytics-to" className={SA_LABEL}>Đến ngày</label>
                <input id="analytics-to" type="date" value={customTo} onChange={(event) => setCustomTo(event.target.value)} className={cn(SA_SELECT, "mt-1.5", SA_FOCUS)} />
              </div>
            </>
          ) : null}
          {data?.period ? (
            <p className={cn("text-xs sm:ml-auto", SA_MUTED)}>
              Kỳ: {data.period.from} → {data.period.to} ({data.period.timezone || "Asia/Ho_Chi_Minh"})
              {data.period.generated_at ? ` · Tạo lúc: ${new Date(data.period.generated_at).toLocaleString("vi-VN")}` : ""}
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
              <KpiCard label="Doanh thu SaaS ròng trong kỳ" value={moneyText(saasRevenue?.collected_net_in_period)} unavailable={saasRevenue?.collected_net_in_period === null || saasRevenue?.collected_net_in_period === undefined} hint="Mô phỏng sandbox; đã trừ hoàn phí" />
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
                      <dt className={cn("text-xs", SA_MUTED)}>{STATE_LABELS[state] ?? state}</dt>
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
