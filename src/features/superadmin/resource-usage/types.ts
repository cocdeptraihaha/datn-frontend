export type ResourceReport = {
  usage?: Record<string, number | null>;
  limits?: Record<string, number | null>;
  exceeded?: string[];
};

export type ResourceRow = {
  tenant?: { id?: string; name?: string | null; status?: string | null } | null;
  report?: ResourceReport | null;
};

export type ResourcesPayload = {
  generated_at?: string | null;
  tenants?: ResourceRow[] | null;
};

export type LimitForm = {
  maxProducts: string;
  maxStaff: string;
  maxStorageMb: string;
  maxDomains: string;
  reason: string;
};

export const RESOURCE_DEFINITIONS: ReadonlyArray<{ key: string; label: string; unit: string }> = [
  { key: "products", label: "Sản phẩm", unit: "" },
  { key: "staff", label: "Nhân viên", unit: "" },
  { key: "storage_mb", label: "Storage", unit: " MB" },
  { key: "database_mb", label: "Database", unit: " MB" },
  { key: "domains", label: "Tên miền", unit: "" },
];

export const readUsage = (row: ResourceRow, key: string): number | null => {
  const value = row.report?.usage?.[key];
  return typeof value === "number" && Number.isFinite(value) ? value : null;
};

export const readLimit = (row: ResourceRow, key: string): number | null => {
  const value = row.report?.limits?.[key];
  return typeof value === "number" && Number.isFinite(value) ? value : null;
};

export const formatUsage = (used: number | null, limit: number | null, unit = ""): string => {
  if (used === null && limit === null) return "Chưa có dữ liệu";
  const left = used === null ? "?" : used.toLocaleString("vi-VN");
  const right = limit === null ? "không giới hạn" : limit.toLocaleString("vi-VN");
  return `${left} / ${right}${unit}`;
};

export const resourceRowStatus = (row: ResourceRow): { status: "ok" | "near" | "over"; label: string } => {
  if ((row.report?.exceeded ?? []).length > 0) return { status: "over", label: "Vượt hạn mức" };
  let near = false;
  for (const resource of RESOURCE_DEFINITIONS) {
    const used = readUsage(row, resource.key);
    const limit = readLimit(row, resource.key);
    if (used === null || limit === null) continue;
    if (used > limit) return { status: "over", label: "Vượt hạn mức" };
    if (limit > 0 && used / limit >= 0.8) near = true;
  }
  return near ? { status: "near", label: "Gần ngưỡng" } : { status: "ok", label: "Trong ngưỡng" };
};

export const resourceDateTime = (value?: string | null): string => {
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
