/** Plan cards can receive either legacy strings or the typed entitlement object. */
export const PLAN_AI_FEATURES = [
  { key: "ai_admin", label: "AI quản trị" },
  { key: "ai_puck", label: "AI thiết kế Puck" },
  { key: "ai_storefront", label: "AI cửa hàng" },
] as const;

export type PlanAiFeatureKey = (typeof PLAN_AI_FEATURES)[number]["key"];
export type PlanAiFeatureMode = "default" | "enabled" | "disabled";
export type PlanFeatureObject = {
  labels?: string[];
  ai_admin?: boolean;
  ai_puck?: boolean;
  ai_storefront?: boolean;
  [key: string]: unknown;
};
export type PlanFeatures = string[] | PlanFeatureObject | null;
export type PlanLimits = Record<string, unknown> | null;

export const COMMERCIAL_PLAN_LIMITS = [
  { key: "products", canonical: "max_products", formKey: "maxProducts", label: "Sản phẩm", unit: "" },
  { key: "staff", canonical: "max_staff", formKey: "maxStaff", label: "Nhân viên", unit: "" },
  { key: "storage_mb", canonical: "max_storage_mb", formKey: "maxStorageMb", label: "Dung lượng media", unit: " MB" },
] as const;
export const MONITORING_PLAN_LIMITS = [
  { key: "domains", canonical: "max_domains", label: "Tên miền", unit: "" },
  { key: "database_mb", canonical: "max_database_mb", label: "Database", unit: " MB" },
] as const;

export type CommercialPlanLimit = (typeof COMMERCIAL_PLAN_LIMITS)[number];
export type CommercialResourceKey = CommercialPlanLimit["key"];
type PlanLimitKey = CommercialResourceKey | (typeof MONITORING_PLAN_LIMITS)[number]["key"];

const own = (object: object, key: string) => Object.prototype.hasOwnProperty.call(object, key);

export function readPlanLimit(limits: PlanLimits | undefined, key: PlanLimitKey): unknown {
  if (!limits) return undefined;
  const canonical = "max_" + key;
  if (own(limits, canonical)) return limits[canonical];
  if (own(limits, key)) return limits[key];
  return undefined;
}

export function formatPlanLimit(value: unknown, unit = "", missingLabel = "Không giới hạn"): string {
  if (value === undefined) return missingLabel;
  if (value === null) return "Không giới hạn";
  const numeric = typeof value === "number" || (typeof value === "string" && value.trim() !== "") ? Number(value) : NaN;
  return Number.isSafeInteger(numeric) && numeric >= 0
    ? numeric.toLocaleString("vi-VN") + unit
    : "Không hợp lệ";
}

/** Legacy machine flags are not marketing labels and must never be rewritten into grants. */
function isLegacyMachineFlag(value: string): boolean {
  return /^(?:feature:|component:)/i.test(value) ||
    value === "premium_components" || PLAN_AI_FEATURES.some(({ key }) => value === key);
}

function humanLabels(value: unknown, excludeMachine = true): string[] {
  if (!Array.isArray(value)) return [];
  return Array.from(new Set(value.flatMap((item) => {
    if (typeof item !== "string") return [];
    const text = item.trim();
    return text && (!excludeMachine || !isLegacyMachineFlag(text)) ? [text] : [];
  })));
}

export function getPlanFeatureLabels(features: unknown): string[] {
  if (Array.isArray(features)) return humanLabels(features);
  if (!features || typeof features !== "object") return [];
  const object = features as Record<string, unknown>;
  if (Array.isArray(object.labels)) return humanLabels(object.labels, false);
  // Mixed legacy PHP array/object responses may have numeric string keys.
  return humanLabels(Object.entries(object).filter(([key]) => /^\d+$/.test(key)).map(([, value]) => value));
}

export function getPlanAiMode(features: unknown, key: PlanAiFeatureKey): PlanAiFeatureMode {
  if (!features || typeof features !== "object" || Array.isArray(features)) return "default";
  const value = (features as Record<string, unknown>)[key];
  return value === true ? "enabled" : value === false ? "disabled" : "default";
}

/** Preserve known legacy machine grants by their original numeric keys and all unknown object keys. */
export function normalizePlanFeatures(features: PlanFeatures | undefined): PlanFeatureObject {
  if (Array.isArray(features)) {
    const object: PlanFeatureObject = { labels: getPlanFeatureLabels(features) };
    features.forEach((value, index) => {
      if (typeof value === "string" && isLegacyMachineFlag(value.trim())) {
        object[String(index)] = value;
      }
    });
    return object;
  }
  if (!features || typeof features !== "object") return {};
  const normalized: PlanFeatureObject = { ...features };
  if (!Array.isArray(features.labels)) {
    const labels = getPlanFeatureLabels(features);
    if (labels.length) {
      normalized.labels = labels;
      for (const [key, value] of Object.entries(normalized)) {
        if (/^\d+$/.test(key) && typeof value === "string" && labels.includes(value.trim())) {
          delete normalized[key];
        }
      }
    }
  }
  return normalized;
}

export function nonnegativeSafeInteger(raw: string): number | null {
  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const value = Number(trimmed);
  return Number.isSafeInteger(value) && value >= 0 ? value : null;
}
