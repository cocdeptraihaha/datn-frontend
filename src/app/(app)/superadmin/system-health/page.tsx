"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  Cpu,
  Database,
  HardDrive,
  Layers,
  RefreshCw,
  Server,
  ShieldCheck,
  Timer,
  Wifi,
} from "lucide-react";
import api from "@/lib/api";
import { unwrapData } from "@/lib/apiEnvelope";
import { toast } from "sonner";
import {
  ApiUnavailableBlock,
  EmptyBlock,
  ErrorBlock,
  KpiCard,
  Notice,
  PageHeader,
  Panel,
  RetryButton,
  SA_BTN,
  SA_BTN_SECONDARY,
  SA_FOCUS,
  SA_MUTED,
  StatusBadge,
} from "@/components/superadmin/ui";
import { PERMISSIONS } from "@/lib/superadmin/contract";
import { useSuperAdminAccess } from "@/components/superadmin/SuperAdminAccess";
import { describeMutationError, isApiUnavailable } from "@/lib/superadmin/api";
import { cn } from "@/lib/utils";

type MetricState = "ok" | "missing" | "error";

type HealthMetric<T = number | null> = {
  value?: T;
  unit?: string | null;
  status?: MetricState | string | null;
  updated_at?: string | null;
};

type HealthAlert = {
  id?: string | number;
  key?: string | null;
  severity?: string | null;
  message?: string | null;
  status?: string | null;
  first_seen_at?: string | null;
  resolved_at?: string | null;
  context?: unknown;
};

type HealthPayload = {
  status?: string | null;
  collected_at?: string | null;
  metrics?: {
    cpu?: HealthMetric;
    memory?: HealthMetric;
    disk?: HealthMetric & { free_bytes?: number | null; total_bytes?: number | null };
    database?: HealthMetric & { ok?: boolean; error?: string | null };
    queue?: { pending?: number | null; failed?: number | null; status?: string | null; updated_at?: string | null };
    uptime?: { seconds?: number | null; status?: string | null; updated_at?: string | null };
    api?: {
      latency_ms?: number | null;
      error_rate_percent?: number | null;
      sample_count?: number | null;
      status?: string | null;
      updated_at?: string | null;
    };
  };
  alerts?: HealthAlert[] | null;
  resolved_alerts?: HealthAlert[] | null;
  missing_sources?: string[] | null;
};

const formatPercent = (value?: number | null): string | undefined =>
  value === null || value === undefined
    ? undefined
    : `${value.toLocaleString("vi-VN", { maximumFractionDigits: 1 })}%`;

const formatBytes = (bytes?: number | null): string | undefined => {
  if (bytes === null || bytes === undefined) return undefined;
  const gb = bytes / (1024 * 1024 * 1024);
  return `${gb.toLocaleString("vi-VN", { maximumFractionDigits: 1 })} GB`;
};

const formatUptime = (seconds?: number | null): string | undefined => {
  if (seconds === null || seconds === undefined) return undefined;
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  return `${days}d ${hours}h ${minutes}m`;
};

const dateTime = (value?: string | null): string => {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleString("vi-VN", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
};

const metricUnavailable = (status?: string | null, value?: number | null): boolean =>
  value === null || value === undefined || ["missing", "error"].includes((status || "").toLowerCase());

const metricHint = (status?: string | null, fallback?: string): string | undefined => {
  const normalized = (status || "").toLowerCase();
  if (normalized === "missing") return "Nguồn đo không có dữ liệu (missing).";
  if (normalized === "error") return "Nguồn đo lỗi (error).";
  return fallback;
};

export default function SuperAdminSystemHealthPage() {
  const access = useSuperAdminAccess();
  const canView = access.can(PERMISSIONS.systemHealthView);

  const query = useQuery({
    queryKey: ["superadmin", "system-health"],
    queryFn: async () => unwrapData<HealthPayload | null>((await api.get("/superadmin/system-health")).data) ?? null,
    enabled: canView,
  });
  const [checkBusy, setCheckBusy] = useState(false);
  const [checkError, setCheckError] = useState<string | null>(null);

  if (!canView) {
    return (
      <div className="space-y-4">
        <PageHeader eyebrow="Quản trị hệ thống" title="Sức khỏe hệ thống" />
        <Notice tone="danger" title="Không có quyền truy cập" role="alert">
          Bạn không có quyền xem sức khỏe hệ thống (system.health.view).
        </Notice>
      </div>
    );
  }

  const data = query.data ?? null;
  const metrics = data?.metrics ?? {};
  const cpu = metrics.cpu;
  const memory = metrics.memory;
  const disk = metrics.disk;
  const database = metrics.database;
  const queue = metrics.queue;
  const uptime = metrics.uptime;
  const apiMetrics = metrics.api;
  const alerts = data?.alerts ?? [];
  const resolvedAlerts = data?.resolved_alerts ?? [];
  const missingSources = data?.missing_sources ?? [];

  const runCheck = async () => {
    if (checkBusy) return;
    setCheckBusy(true);
    setCheckError(null);
    try {
      await api.post("/superadmin/system-health/check");
      toast.success("Đã thu thập lại số đo sức khỏe hệ thống.");
      void query.refetch();
    } catch (error: unknown) {
      const message = describeMutationError(error, "Kiểm tra sức khỏe thất bại.");
      setCheckError(message);
      toast.error(message);
    } finally {
      setCheckBusy(false);
    }
  };

  const queueValue =
    queue?.status === "missing" || (queue?.pending === null && queue?.failed === null)
      ? undefined
      : `${queue?.pending ?? 0} chờ · ${queue?.failed ?? 0} lỗi`;

  return (
    <div className="space-y-4 sm:space-y-6">
      <PageHeader
        eyebrow="Quản trị hệ thống"
        title="Sức khỏe hệ thống"
        description="CPU, RAM, đĩa, database, queue, uptime, lỗi API và độ trễ; nguồn đo thiếu báo `missing`, không bịa số. Cảnh báo mở/hết theo ngưỡng và lưu lịch sử."
        actions={
          <>
            <button type="button" onClick={() => void runCheck()} disabled={checkBusy} className={cn(SA_BTN, SA_FOCUS)}>
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              {checkBusy ? "Đang kiểm tra…" : "Kiểm tra ngay"}
            </button>
            <button type="button" onClick={() => void query.refetch()} disabled={query.isFetching} className={cn(SA_BTN_SECONDARY, SA_FOCUS)}>
              <RefreshCw className={cn("h-4 w-4", query.isFetching && "motion-safe:animate-spin")} aria-hidden="true" /> Làm mới
            </button>
          </>
        }
      />

      {checkError ? (
        <Notice tone="danger" role="alert" title="Không kiểm tra được">
          {checkError}
        </Notice>
      ) : null}

      {query.isLoading ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" aria-busy="true">
          {[0, 1, 2, 3].map((item) => (
            <div key={item} className="h-28 animate-pulse rounded-xl border border-[var(--sa-border)] bg-[var(--sa-panel)] motion-reduce:animate-none" />
          ))}
        </div>
      ) : query.isError ? (
        <div className="space-y-3">
          {isApiUnavailable(query.error) ? (
            <ApiUnavailableBlock endpoint="GET /superadmin/system-health" onRetry={() => void query.refetch()} retrying={query.isFetching} />
          ) : (
            <ErrorBlock error={query.error} title="Không tải được sức khỏe hệ thống" onRetry={() => void query.refetch()} retrying={query.isFetching} />
          )}
          <RetryButton onClick={() => void query.refetch()} busy={query.isFetching} />
        </div>
      ) : !data ? (
        <EmptyBlock>Chưa có dữ liệu sức khỏe hệ thống.</EmptyBlock>
      ) : (
        <>
          <Panel title="Trạng thái tổng hợp" description={`Thu thập lúc: ${dateTime(data.collected_at)}`}>
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge
                status={data.status === "ok" ? "active" : data.status === "warning" ? "pending" : "failed"}
                label={data.status === "ok" ? "Ổn định" : data.status === "warning" ? "Cảnh báo" : data.status === "degraded" ? "Suy giảm" : data.status || "Chưa rõ"}
              />
              <span className={cn("text-xs", SA_MUTED)}>Số cảnh báo đang mở: {alerts.length}</span>
              <span className={cn("text-xs", SA_MUTED)}>Nguồn thiếu: {missingSources.length}</span>
            </div>
          </Panel>

          {missingSources.length > 0 ? (
            <Notice tone="warning" title="Thiếu nguồn đo">
              Các metric đang thiếu dữ liệu: {missingSources.join(", ")}.
            </Notice>
          ) : null}

          <section aria-label="Chỉ số hạ tầng" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <KpiCard
              label="CPU"
              value={formatPercent(cpu?.value)}
              unavailable={metricUnavailable(cpu?.status, cpu?.value)}
              hint={metricHint(cpu?.status, "Đơn vị: phần trăm")}
              icon={Cpu}
            />
            <KpiCard
              label="RAM"
              value={formatPercent(memory?.value)}
              unavailable={metricUnavailable(memory?.status, memory?.value)}
              hint={metricHint(memory?.status, "Đơn vị: phần trăm")}
              icon={Server}
            />
            <KpiCard
              label="Dung lượng đĩa"
              value={formatPercent(disk?.value)}
              unavailable={metricUnavailable(disk?.status, disk?.value)}
              hint={
                metricHint(
                  disk?.status,
                  disk?.free_bytes !== null && disk?.free_bytes !== undefined
                    ? `Còn trống: ${formatBytes(disk.free_bytes)} / ${formatBytes(disk.total_bytes)}`
                    : "Dung lượng đã dùng",
                )
              }
              icon={HardDrive}
            />
            <KpiCard
              label="Database"
              value={
                metricUnavailable(database?.status, database?.value)
                  ? undefined
                  : `${Number(database?.value).toLocaleString("vi-VN")} ms`
              }
              unavailable={metricUnavailable(database?.status, database?.value) && database?.status !== "error"}
              hint={
                database?.status === "error"
                  ? `Lỗi kết nối: ${database?.error || "không rõ"}`
                  : database?.ok === false
                    ? "Không kết nối được"
                    : metricHint(database?.status, "Độ trễ truy vấn")
              }
              icon={Database}
            />
            <KpiCard
              label="Queue"
              value={queueValue}
              unavailable={!queueValue}
              hint={metricHint(queue?.status, "Hàng đợi jobs")}
              icon={Layers}
            />
            <KpiCard
              label="Uptime"
              value={formatUptime(uptime?.seconds)}
              unavailable={metricUnavailable(uptime?.status, uptime?.seconds)}
              hint={
                uptime?.seconds !== null && uptime?.seconds !== undefined
                  ? `${uptime.seconds.toLocaleString("vi-VN")} giây`
                  : metricHint(uptime?.status)
              }
              icon={Timer}
            />
            <KpiCard
              label="Độ trễ API"
              value={
                apiMetrics?.latency_ms === null || apiMetrics?.latency_ms === undefined
                  ? undefined
                  : `${Number(apiMetrics.latency_ms).toLocaleString("vi-VN")} ms`
              }
              unavailable={apiMetrics?.latency_ms === null || apiMetrics?.latency_ms === undefined || (apiMetrics?.sample_count ?? 0) === 0}
              hint={metricHint(apiMetrics?.status, `${apiMetrics?.sample_count ?? 0} mẫu gần nhất`)}
              icon={Wifi}
            />
            <KpiCard
              label="Tỷ lệ lỗi API"
              value={formatPercent(apiMetrics?.error_rate_percent)}
              unavailable={
                apiMetrics?.error_rate_percent === null ||
                apiMetrics?.error_rate_percent === undefined ||
                (apiMetrics?.sample_count ?? 0) === 0
              }
              hint={metricHint(apiMetrics?.status, "Tính trên mẫu request gần nhất")}
              icon={AlertTriangle}
            />
          </section>

          <Panel title="Cảnh báo đang mở" description="Xuất hiện khi vượt ngưỡng và tự hết khi phục hồi">
            {alerts.length === 0 ? (
              <Notice tone="muted">Chưa có cảnh báo hạ tầng nào.</Notice>
            ) : (
              <ul className="space-y-2">
                {alerts.map((alert, index) => (
                  <li key={alert.id ?? `${alert.key ?? index}`}>
                    <Notice
                      tone={alert.severity === "critical" ? "danger" : "warning"}
                      title={`${alert.message || alert.key || "Cảnh báo"}${alert.severity ? ` · ${alert.severity}` : ""}`}
                    >
                      Mở từ: {dateTime(alert.first_seen_at)}
                      {alert.key ? ` · Khóa: ${alert.key}` : ""}
                    </Notice>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          {resolvedAlerts.length > 0 ? (
            <Panel title="Cảnh báo đã phục hồi" description="10 cảnh báo hết gần nhất">
              <ul className="space-y-2">
                {resolvedAlerts.map((alert, index) => (
                  <li key={alert.id ?? `resolved-${index}`} className="rounded-lg bg-[var(--sa-panel-raised)] px-3 py-2 text-sm">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge status="resolved" />
                      <span className="font-medium">{alert.message || alert.key || "Cảnh báo"}</span>
                    </div>
                    <p className={cn("mt-1 text-xs", SA_MUTED)}>
                      Mở: {dateTime(alert.first_seen_at)} · Hết: {dateTime(alert.resolved_at)}
                    </p>
                  </li>
                ))}
              </ul>
            </Panel>
          ) : null}
        </>
      )}
    </div>
  );
}
