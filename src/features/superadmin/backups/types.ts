export type BackupRow = {
  id: string | number;
  filename?: string | null;
  disk?: string | null;
  scope?: string | null;
  status?: string | null;
  started_at?: string | null;
  finished_at?: string | null;
  size_bytes?: number | null;
  checksum?: string | null;
  triggered_by?: string | number | null;
  restore_drill_at?: string | null;
  restore_duration_ms?: number | null;
  restore_report?: unknown;
  error?: string | null;
};

export type DrillResult = {
  run?: BackupRow | null;
  report?: unknown;
};

export const backupDateTime = (value?: string | null): string => {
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

export const formatBackupSize = (bytes?: number | null): string => {
  if (bytes === null || bytes === undefined) return "Chưa có dữ liệu";
  const mb = bytes / (1024 * 1024);
  return mb >= 1024
    ? `${(mb / 1024).toLocaleString("vi-VN", { maximumFractionDigits: 2 })} GB`
    : `${mb.toLocaleString("vi-VN", { maximumFractionDigits: 1 })} MB`;
};

export const backupStatusLabel = (status?: string | null): string => {
  switch ((status || "").toLowerCase()) {
    case "completed":
    case "success":
      return "Thành công";
    case "failed":
    case "error":
      return "Thất bại";
    case "running":
      return "Đang chạy";
    default:
      return status || "Chưa rõ";
  }
};

export const backupStatusTone = (status?: string | null): string => {
  switch ((status || "").toLowerCase()) {
    case "completed":
    case "success":
      return "success";
    case "failed":
    case "error":
      return "failed";
    default:
      return "pending";
  }
};
