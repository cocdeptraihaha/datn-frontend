import api from "@/lib/api";
import { unwrapData, unwrapMeta } from "@/lib/apiEnvelope";
import { superadminEndpoint } from "@/lib/superadmin/contract";

export type TenantUser = {
  id: string | number;
  name?: string | null;
  email?: string | null;
  email_verified_at?: string | null;
  pivot?: { role?: string | null } | null;
};

export type TenantDomain = {
  id: string | number;
  domain?: string | null;
  kind?: string | null;
  status?: string | null;
  verification_token?: string | null;
  ssl_status?: string | null;
  ssl_error?: string | null;
  verified_at?: string | null;
  created_at?: string | null;
};

export type TenantStatusHistory = {
  id?: string | number;
  from_status?: string | null;
  to_status?: string | null;
  reason?: string | null;
  actor?: { name?: string | null; email?: string | null } | string | null;
  created_at?: string | null;
};

export type TenantSubscription = {
  id: string | number;
  status?: string | null;
  starts_at?: string | null;
  ends_at?: string | null;
  trial_ends_at?: string | null;
  plan_id?: number | string | null;
  plan?: { id?: number | string | null; name?: string | null; price?: number | null } | null;
};

export function effectiveTenantSubscription(
  subscriptions: TenantSubscription[],
  tenantStatus?: string | null,
  now = Date.now(),
): TenantSubscription | null {
  if (tenantStatus && !["active", "suspended"].includes(tenantStatus)) return null;
  // Only the latest assignment can be effective; cancelled or expired assignments
  // cannot resurrect an older active subscription.
  const latest = subscriptions.reduce<TenantSubscription | null>(
    (current, item) => !current || Number(item.id) > Number(current.id) ? item : current,
    null,
  );
  if (!latest || !latest.plan || !["active", "trialing"].includes(latest.status ?? "")) return null;
  const end = latest.status === "trialing" ? latest.trial_ends_at ?? latest.ends_at : latest.ends_at;
  if (latest.starts_at && Date.parse(latest.starts_at) > now) return null;
  if (end ? Date.parse(end) <= now : latest.status === "trialing") return null;
  return latest;
}

export type OwnershipTransfer = {
  id?: string | number;
  from_user?: { name?: string | null; email?: string | null } | null;
  to_user?: { name?: string | null; email?: string | null } | null;
  reason?: string | null;
  created_at?: string | null;
  status?: string | null;
};

export type TenantDetail = {
  id: string | number;
  status?: string | null;
  store_name?: string | null;
  data?: { store_name?: string | null } | null;
  features_override?: unknown;
  domains?: TenantDomain[] | null;
  users?: TenantUser[] | null;
  subscriptions?: TenantSubscription[] | null;
  ownership_transfers?: OwnershipTransfer[] | null;
  locked_reason?: string | null;
  status_reason?: string | null;
};

export type TenantStats = { products_count?: number | null; orders_count?: number | null } | null;

export type TransferPreview = {
  tenant?: { id?: string | number; name?: string | null } | null;
  new_owner?: {
    id?: string | number;
    name?: string | null;
    email?: string | null;
    role_before?: string | null;
    role_after?: string | null;
  } | null;
  current_owner?: {
    id?: string | number;
    name?: string | null;
    email?: string | null;
    role_after?: string | null;
  } | null;
  impact?: {
    memberships?: Array<{ user_id?: string | number; change?: string }>;
    subscriptions_moved?: Array<string | number> | number;
    existing_sessions?: string;
    other_shops_unchanged?: string[];
  } | null;
  confirmation?: {
    target_email?: string | null;
    requires?: string[];
    ownership_revision?: string | null;
  } | null;
  warnings?: string[] | null;
};

export type TenantMeta = {
  stats?: TenantStats;
  usage?: { usage?: Record<string, number>; limits?: Record<string, number | null>; exceeded?: string[] } | null;
  domains?: TenantDomain[] | null;
  status_history?: TenantStatusHistory[] | null;
  subscriptions_history?: TenantSubscription[] | null;
  feature_flags?: Record<string, boolean> | null;
  history?: Array<Record<string, unknown>> | null;
};

export type TenantDetailPayload = {
  tenant: TenantDetail | null;
  stats: TenantStats;
  meta: TenantMeta;
};

const dateFormatter = new Intl.DateTimeFormat("vi-VN", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  timeZone: "Asia/Ho_Chi_Minh",
});
const countFormatter = new Intl.NumberFormat("vi-VN");

export const formatTenantDate = (value?: string | null): string => {
  if (!value) return "Chưa có";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Không hợp lệ" : dateFormatter.format(date);
};

export const formatTenantCount = (value?: number | null): string =>
  typeof value === "number" && Number.isFinite(value) ? countFormatter.format(value) : "—";

export const asArray = <T,>(value?: T[] | null): T[] => (Array.isArray(value) ? value : []);

export async function fetchTenantDetail(tenantId: string): Promise<TenantDetailPayload> {
  const response = await api.get(superadminEndpoint("tenants", tenantId));
  const tenant = unwrapData<TenantDetail | null>(response.data) ?? null;
  const meta = unwrapMeta(response.data) as TenantMeta;
  const stats = meta.stats ?? null;
  return { tenant, stats, meta };
}

export const describeTransferImpact = (preview: TransferPreview): string[] => {
  const lines: string[] = [];
  const impact = preview.impact;
  if (!impact) return lines;
  if (impact.memberships?.length) {
    for (const item of impact.memberships) {
      lines.push(`Thành viên #${item.user_id ?? "?"}: ${item.change || "thay đổi vai trò"}`);
    }
  }
  if (Array.isArray(impact.subscriptions_moved) && impact.subscriptions_moved.length > 0) {
    lines.push(`Đăng ký chuyển chủ: ${impact.subscriptions_moved.join(", ")}`);
  } else if (typeof impact.subscriptions_moved === "number") {
    lines.push(`Số đăng ký chuyển chủ: ${impact.subscriptions_moved}`);
  }
  if (impact.existing_sessions) lines.push(impact.existing_sessions);
  if (impact.other_shops_unchanged?.length) {
    lines.push(`Cửa hàng khác không đổi: ${impact.other_shops_unchanged.join(", ")}`);
  }
  return lines;
};
