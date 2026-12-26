import { unwrapData } from "@/lib/apiEnvelope";

export const ENTITLEMENT_RESOURCES = ["products", "staff", "storage_mb", "domains", "database_mb"] as const;
export type EntitlementResource = typeof ENTITLEMENT_RESOURCES[number];
export const ENTITLEMENT_FEATURES = ["ai_admin", "ai_puck", "ai_storefront"] as const;
export type EntitlementFeature = typeof ENTITLEMENT_FEATURES[number];
type Counts = Record<EntitlementResource, number | null>;
type Features = Record<EntitlementFeature, boolean>;
export type MerchantEntitlements = {
  tenant_id: string;
  status: string;
  active: boolean;
  plan: { id: number; name: string; slug?: string | null; interval?: string | null } | null;
  ends_at: string | null;
  features: Features;
  usage: Counts;
  limits: Counts;
  remaining: Counts;
  exceeded: string[];
  storage_bytes: number | null;
  storage_limit_bytes: number | null;
  storage_remaining_bytes: number | null;
  sources: Record<string, unknown>;
  overrides: Record<string, unknown>;
  plan_limits: Record<string, unknown>;
};

export const RESOURCE_LABELS: Record<EntitlementResource, string> = {
  products: "Sản phẩm", staff: "Nhân viên", storage_mb: "Dung lượng media",
  domains: "Tên miền riêng (theo dõi)", database_mb: "Cơ sở dữ liệu (theo dõi)",
};
export const FEATURE_LABELS: Record<EntitlementFeature, string> = {
  ai_admin: "AI quản trị cửa hàng", ai_puck: "AI thiết kế giao diện", ai_storefront: "AI tư vấn khách mua",
};

const record = (value: unknown): Record<string, unknown> | null =>
  typeof value === "object" && value !== null && !Array.isArray(value) ? value as Record<string, unknown> : null;
const count = (value: unknown): value is number | null =>
  value === null || (typeof value === "number" && Number.isFinite(value) && value >= 0);
const counts = (value: unknown): Counts | null => {
  const obj = record(value);
  if (!obj || !ENTITLEMENT_RESOURCES.every(key => count(obj[key]))) return null;
  return Object.fromEntries(ENTITLEMENT_RESOURCES.map(key => [key, obj[key]])) as Counts;
};

/** Never interpret malformed or absent limits as unlimited. */
export function parseMerchantEntitlements(payload: unknown): MerchantEntitlements {
  const data = record(unwrapData<unknown>(payload));
  const usage = counts(data?.usage);
  const limits = counts(data?.limits);
  const remaining = counts(data?.remaining);
  const features = record(data?.features);
  const validFeatures = features && ENTITLEMENT_FEATURES.every(key => typeof features[key] === "boolean");
  if (!data || typeof data.tenant_id !== "string" || !data.tenant_id.trim() || typeof data.active !== "boolean" || typeof data.status !== "string" ||
      !usage || !limits || !remaining || !validFeatures ||
      !count(data.storage_bytes) || !count(data.storage_limit_bytes) || !count(data.storage_remaining_bytes)) {
    throw new Error("Không thể xác minh dữ liệu quyền và hạn mức gói cước.");
  }
  const rawPlan = record(data.plan);
  const plan = rawPlan && typeof rawPlan.id === "number" && typeof rawPlan.name === "string"
    ? { id: rawPlan.id, name: rawPlan.name, slug: typeof rawPlan.slug === "string" ? rawPlan.slug : null, interval: typeof rawPlan.interval === "string" ? rawPlan.interval : null }
    : null;
  return {
    tenant_id: data.tenant_id, status: data.status, active: data.active, plan,
    ends_at: typeof data.ends_at === "string" ? data.ends_at : null,
    features: Object.fromEntries(ENTITLEMENT_FEATURES.map(key => [key, features[key]])) as Features,
    usage, limits, remaining,
    exceeded: Array.isArray(data.exceeded) ? data.exceeded.filter((v): v is string => typeof v === "string") : [],
    storage_bytes: data.storage_bytes, storage_limit_bytes: data.storage_limit_bytes, storage_remaining_bytes: data.storage_remaining_bytes,
    sources: record(data.sources) ?? {}, overrides: record(data.overrides) ?? {}, plan_limits: record(data.plan_limits) ?? {},
  };
}

export type EntitlementRead = { data?: MerchantEntitlements; isPending: boolean; isError: boolean };
export type EntitlementGate = { blocked: boolean; reason: string | null; state: "allowed" | "unlimited" | "permission" | "checking" | "unknown" | "inactive" | "at_limit" | "over_limit" | "feature" };
const deny = (state: EntitlementGate["state"], reason: string): EntitlementGate => ({ blocked: true, reason, state });
const allow = (state: "allowed" | "unlimited" = "allowed"): EntitlementGate => ({ blocked: false, reason: null, state });

export const subscriptionStatusLabel = (status: string) => ({
  active: "Đang hoạt động", trialing: "Đang dùng thử", expired: "Đã hết hạn",
  none: "Chưa có gói", cancelled: "Đã hủy", past_due: "Quá hạn", suspended: "Tạm ngừng",
  not_started: "Chưa đến ngày hiệu lực",
}[status] ?? "Chưa xác định");

function commonGate(read: EntitlementRead, permitted: boolean, canWrite: boolean): EntitlementGate | null {
  if (!permitted) return deny("permission", "Bạn không có quyền thực hiện thao tác này.");
  if (!canWrite) return deny("inactive", "Cửa hàng đang tạm dừng thao tác ghi.");
  if (read.isPending && !read.data) return deny("checking", "Đang kiểm tra quyền và hạn mức gói cước.");
  if (!read.data || read.isError) return deny("unknown", "Chưa xác minh được hạn mức. Hãy làm mới trước khi thực hiện.");
  if (!read.data.active) return deny("inactive", "Gói cước chưa có hiệu lực hoặc đã hết hạn. Hãy kiểm tra gói cước để tiếp tục.");
  return null;
}

export function quotaGate(read: EntitlementRead, resource: "products" | "staff" | "storage_mb", permitted = true, canWrite = true): EntitlementGate {
  const blocked = commonGate(read, permitted, canWrite);
  if (blocked) return blocked;
  const data = read.data!;
  const limit = resource === "storage_mb" ? data.storage_limit_bytes : data.limits[resource];
  const usage = resource === "storage_mb" ? data.storage_bytes : data.usage[resource];
  const left = resource === "storage_mb" ? data.storage_remaining_bytes : data.remaining[resource];
  if (usage === null) return deny("unknown", "Chưa đo được mức sử dụng. Hãy làm mới trước khi thêm.");
  if (limit === null) {
    // Even if the rounded storage limit is present but the exact field is
    // unknown, it is not an unlimited allowance.
    return resource === "storage_mb" && data.limits.storage_mb !== null
      ? deny("unknown", "Chưa xác minh được hạn mức dung lượng chính xác.") : allow("unlimited");
  }
  if (left === null) return deny("unknown", "Chưa đo được mức sử dụng. Hãy làm mới trước khi thêm.");
  if (usage > limit || data.exceeded.includes(resource)) {
    return deny("over_limit", `Đã vượt hạn mức ${RESOURCE_LABELS[resource].toLowerCase()}. Có thể xem, sửa hoặc giảm dữ liệu hiện có; không thể thêm mới.`);
  }
  if (usage >= limit || left <= 0) return deny("at_limit", `Đã dùng hết hạn mức ${RESOURCE_LABELS[resource].toLowerCase()}. Hãy giảm mức sử dụng hoặc kiểm tra gói cước.`);
  return allow();
}

/** Compare compressed bytes to the exact remaining storage; the server
 * repeats this check atomically, so concurrent uploads cannot overrun it. */
export function storageUploadReason(read: EntitlementRead, bytes: number): string | null {
  const gate = quotaGate(read, "storage_mb");
  if (gate.blocked) return gate.reason;
  const remaining = read.data?.storage_remaining_bytes;
  if (typeof remaining === "number" && bytes > remaining) return "Tệp này vượt phần dung lượng media còn lại của gói cước.";
  return null;
}

export function featureGate(read: EntitlementRead, feature: EntitlementFeature, permitted = true, canWrite = true): EntitlementGate {
  const blocked = commonGate(read, permitted, canWrite);
  if (blocked) return blocked;
  return read.data!.features[feature] ? allow() : deny("feature", `${FEATURE_LABELS[feature]} không thuộc gói cước hiện tại.`);
}

const numberLabel = (number: number) => number.toLocaleString("vi-VN", { maximumFractionDigits: 2 });
export function quotaDisplay(data: MerchantEntitlements, resource: EntitlementResource) {
  const storage = resource === "storage_mb";
  const monitoring = resource === "database_mb" || resource === "domains";
  const unit = storage || resource === "database_mb" ? " MB" : "";
  const toDisplay = (value: number | null) => value === null ? null : (storage && value > 0 && value < 10486 ? "<0,01" : numberLabel(storage ? value / 1048576 : value)) + unit;
  const limit = storage ? data.storage_limit_bytes : data.limits[resource];
  const usage = storage ? data.storage_bytes : data.usage[resource];
  const remaining = storage ? data.storage_remaining_bytes : data.remaining[resource];
  const validUnlimited = limit === null && (!storage || data.limits.storage_mb === null);
  const label = `${toDisplay(usage) ?? "Chưa đo được"} / ${validUnlimited ? "Không giới hạn" : toDisplay(limit) ?? "Chưa xác minh"}`;
  const left = validUnlimited ? null : toDisplay(remaining);
  const status = usage === null ? "Chưa đo được" : limit === null ? (validUnlimited ? "Không giới hạn" : "Chưa xác minh") :
    usage > limit ? "Vượt hạn mức" : usage === limit ? "Đã dùng hết" : left !== null ? `Còn ${left}` : "Chưa xác minh";
  const percent = limit !== null && limit > 0 && usage !== null ? Math.min(100, Math.round(usage / limit * 100)) : null;
  return { label, status, percent, monitoring, over: usage !== null && limit !== null && usage > limit, full: usage !== null && limit !== null && usage >= limit };
}
