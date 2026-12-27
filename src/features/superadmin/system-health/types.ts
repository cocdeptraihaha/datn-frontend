export type MetricState = "ok" | "missing" | "error";

export type HealthMetric<T = number | null> = {
  value?: T;
  unit?: string | null;
  status?: MetricState | string | null;
  updated_at?: string | null;
};

export type HealthAlert = {
  id?: string | number;
  key?: string | null;
  severity?: string | null;
  message?: string | null;
  status?: string | null;
  first_seen_at?: string | null;
  resolved_at?: string | null;
  context?: unknown;
};

export type HealthPayload = {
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
      latency_p95_ms?: number | null;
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

export const formatHealthPercent = (value?: number | null): string | undefined =>
  value === null || value === undefined
    ? undefined
    : `${value.toLocaleString("vi-VN", { maximumFractionDigits: 1 })}%`;

export const formatHealthBytes = (bytes?: number | null): string | undefined => {
  if (bytes === null || bytes === undefined) return undefined;
  const gb = bytes / (1024 * 1024 * 1024);
  return `${gb.toLocaleString("vi-VN", { maximumFractionDigits: 1 })} GB`;
};

export const formatHealthUptime = (seconds?: number | null): string | undefined => {
  if (seconds === null || seconds === undefined) return undefined;
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  return `${days}d ${hours}h ${minutes}m`;
};

export const healthDateTime = (value?: string | null): string => {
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

export const metricUnavailable = (status?: string | null, value?: number | null): boolean =>
  value === null || value === undefined || ["missing", "error"].includes((status || "").toLowerCase());

export const metricHint = (status?: string | null, fallback?: string): string | undefined => {
  const normalized = (status || "").toLowerCase();
  if (normalized === "missing") return "Nguồn đo không có dữ liệu (missing).";
  if (normalized === "error") return "Nguồn đo lỗi (error).";
  return fallback;
};

export type HealthTrendPoint = {
  collected_at: string;
  cpu_percent: number | null;
  memory_percent: number | null;
  api_p95_ms: number | null;
  api_sample_count: number | null;
};

export type HealthSnapshotFeed = {
  latest: HealthPayload | null;
  history: HealthTrendPoint[];
  window_minutes: number;
  collected_every_seconds: number;
  server_time: string;
};
