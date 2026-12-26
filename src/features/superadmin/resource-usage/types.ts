import {
  COMMERCIAL_PLAN_LIMITS,
  MONITORING_PLAN_LIMITS,
  formatPlanLimit,
  nonnegativeSafeInteger,
  type CommercialResourceKey,
} from "@/lib/plan-entitlement-display";
import type { DomainItem } from "../domains/types";

type ResourceValues = Record<string, number | null>;

export type ResourceReport = {
  active?: boolean;
  valid?: boolean;
  usage?: ResourceValues;
  plan_limits?: ResourceValues;
  limits?: ResourceValues;
  overrides?: ResourceValues;
  remaining?: ResourceValues;
  exceeded?: string[];
  sources?: Record<string, string>;
};

export type ResourceRow = {
  tenant?: { id?: string; name?: string | null; status?: string | null } | null;
  report?: ResourceReport | null;
};

export type ResourcesMeta = {
  current_page?: number;
  last_page?: number;
  per_page?: number;
  total?: number;
};

export type ResourcesPayload = {
  generated_at?: string | null;
  tenants?: ResourceRow[] | null;
  meta?: ResourcesMeta | null;
  domains?: DomainItem[] | null;
};

export function resourceReportActive(row: ResourceRow): boolean | undefined {
  const active = row.report?.active;
  return typeof active === "boolean" ? active : row.report?.valid;
}

export type LimitMode = "inherit" | "unlimited" | "finite";
export type LimitSelection = { mode: LimitMode; value: string };
export type LimitForm = Record<CommercialResourceKey, LimitSelection> & { reason: string };

export const RESOURCE_DEFINITIONS = [
  ...COMMERCIAL_PLAN_LIMITS.map((field) => ({ ...field, monitoring: false })),
  ...MONITORING_PLAN_LIMITS.map((field) => ({ ...field, monitoring: true })),
];

const own = (object: object, key: string) => Object.prototype.hasOwnProperty.call(object, key);
const validNumeric = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value) && value >= 0;

/** Distinguish absent/invalid from a deliberate null (unlimited). Accept old canonical key aliases. */
export function readResourceValue(values: ResourceValues | undefined, key: string): number | null | undefined {
  if (!values) return undefined;
  const canonical = "max_" + key;
  const value = own(values, key) ? values[key] : own(values, canonical) ? values[canonical] : undefined;
  return value === null ? null : validNumeric(value) ? value : undefined;
}

export const readUsage = (row: ResourceRow, key: string): number | null => {
  const value = readResourceValue(row.report?.usage, key);
  return validNumeric(value) ? value : null;
};

export const readLimit = (row: ResourceRow, key: string): number | null | undefined =>
  readResourceValue(row.report?.limits, key);

export const readPlanLimit = (row: ResourceRow, key: string): number | null | undefined =>
  readResourceValue(row.report?.plan_limits, key);

export const readOverride = (row: ResourceRow, key: string): number | null | undefined =>
  readResourceValue(row.report?.overrides, key);

export const readRemaining = (row: ResourceRow, key: string): number | null | undefined =>
  readResourceValue(row.report?.remaining, key);

export function createLimitForm(row: ResourceRow): LimitForm {
  const selection = (key: CommercialResourceKey): LimitSelection => {
    const override = readOverride(row, key);
    if (override === undefined) return { mode: "inherit", value: "" };
    if (override === null) return { mode: "unlimited", value: "" };
    return { mode: "finite", value: String(override) };
  };
  return {
    products: selection("products"),
    staff: selection("staff"),
    storage_mb: selection("storage_mb"),
    reason: "",
  };
}

export function validateLimitForm(form: LimitForm): Partial<Record<keyof LimitForm, string>> {
  const errors: Partial<Record<keyof LimitForm, string>> = {};
  for (const { key } of COMMERCIAL_PLAN_LIMITS) {
    if (form[key].mode === "finite" && nonnegativeSafeInteger(form[key].value) === null) {
      errors[key] = "Hạn mức phải là số nguyên không âm.";
    }
  }
  if (!form.reason.trim()) errors.reason = "Vui lòng nhập lý do điều chỉnh ngoại lệ.";
  else if (form.reason.trim().length > 500) errors.reason = "Lý do tối đa 500 ký tự.";
  return errors;
}

export function buildOverrideChanges(original: LimitForm, form: LimitForm) {
  const limits: Record<string, number | null> = {};
  const reset: string[] = [];
  for (const { key, canonical } of COMMERCIAL_PLAN_LIMITS) {
    const before = original[key];
    const after = form[key];
    if (before.mode === after.mode && (after.mode !== "finite" || Number(before.value) === Number(after.value))) continue;
    if (after.mode === "inherit") {
      reset.push(canonical);
    } else if (after.mode === "unlimited") {
      limits[canonical] = null;
    } else {
      const value = nonnegativeSafeInteger(after.value);
      if (value !== null) limits[canonical] = value;
    }
  }
  return { limits, reset, reason: form.reason.trim() };
}

export const formatUsage = (used: number | null, limit: number | null | undefined, unit = "", valid?: boolean): string => {
  const left = used === null ? "Chưa có dữ liệu" : used.toLocaleString("vi-VN") + unit;
  if (valid === false) return left + " · Gói không hiệu lực";
  if (valid !== true) return left + " · Chưa xác minh gói";
  return left + " / " + formatPlanLimit(limit, unit, "Chưa có hạn mức");
};

export function formatMonitoringUsage(row: ResourceRow, key: string, unit = ""): string {
  const used = readUsage(row, key);
  return used === null ? "Chưa có dữ liệu" : used.toLocaleString("vi-VN") + unit + " · Chỉ theo dõi";
}

export function limitSource(row: ResourceRow, key: string): string {
  if (resourceReportActive(row) !== true) return "";
  if (!row.report?.overrides) return "Chưa xác minh nguồn";
  return readOverride(row, key) === undefined ? "Theo gói" : "Ngoại lệ";
}

export const resourceRowStatus = (row: ResourceRow): { status: "ok" | "near" | "over" | "invalid" | "unknown"; label: string } => {
  if (resourceReportActive(row) === false) return { status: "invalid", label: "Gói không hiệu lực" };
  if (resourceReportActive(row) !== true) return { status: "unknown", label: "Chưa xác minh" };
  if ((row.report?.exceeded ?? []).some((key) => COMMERCIAL_PLAN_LIMITS.some((field) => field.key === key || field.canonical === key))) {
    return { status: "over", label: "Vượt hạn mức" };
  }
  let near = false;
  let unknown = false;
  for (const { key } of COMMERCIAL_PLAN_LIMITS) {
    const used = readUsage(row, key);
    const limit = readLimit(row, key);
    if (used === null || limit === undefined) {
      unknown = true;
      continue;
    }
    if (limit === null) continue;
    if (used > limit) return { status: "over", label: "Vượt hạn mức" };
    if (limit === 0 || used / limit >= 0.8) near = true;
  }
  if (near) return { status: "near", label: "Gần hoặc đã hết hạn mức" };
  if (unknown) return { status: "unknown", label: "Chưa đủ dữ liệu" };
  return { status: "ok", label: "Trong ngưỡng" };
};

export const resourceDateTime = (value?: string | null): string => {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleString("vi-VN", {
        day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit",
      });
};
