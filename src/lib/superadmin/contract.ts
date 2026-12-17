/**
 * Hợp đồng API và phân quyền của Super Admin Portal.
 *
 * Nguồn: `backend/docs/sa-api.md`, `backend/routes/api.php` và
 * `backend/config/platform_rbac.php`. Mọi resource dùng `/superadmin/<kebab-case>`.
 * Khi backend chưa có endpoint, trang xử lý tường minh bằng trạng thái
 * "API chưa sẵn sàng".
 */

export const SUPERADMIN_BASE = "/superadmin";

export const superadminEndpoint = (resource: string, id?: string | number) => {
  const clean = resource.replace(/^\/+/, "");
  const base = `${SUPERADMIN_BASE}/${clean}`;
  return id === undefined || id === null ? base : `${base}/${encodeURIComponent(String(id))}`;
};

export const SUPERADMIN_RESOURCES = {
  dashboard: "dashboard",
  accessContext: "access-context",
  analytics: "analytics",
  tenants: "tenants",
  tenantExport: "tenants/export",
  apps: "apps",
  users: "users",
  roles: "roles",
  domains: "domains",
  plans: "plans",
  subscriptions: "subscriptions",
  invoices: "invoices",
  transactions: "transactions",
  coupons: "coupons",
  paymentMonitoring: "payment-monitoring",
  templates: "templates",
  components: "components",
  featureFlags: "feature-flags",
  supportTickets: "support-tickets",
  announcements: "announcements",
  supportAccess: "support-access",
  systemHealth: "system-health",
  resources: "resources",
  auditLogs: "audit-logs",
  securityLoginAttempts: "security/login-attempts",
  backups: "backups",
  settings: "settings",
} as const;

/**
 * Permission keys theo `config/platform_rbac.php`.
 * Các bí danh giữ tên cũ để component dễ đọc, nhưng đều map về key backend.
 */
export const PERMISSIONS = {
  platformView: "platform.view",
  dashboardView: "platform.view",
  analyticsView: "platform.view",
  analyticsExport: "tenants.view",
  tenantsView: "tenants.view",
  tenantsManage: "tenants.manage",
  tenantsCreate: "tenants.manage",
  tenantsExport: "tenants.view",
  tenantsTransfer: "tenants.manage",
  appsView: "apps.view",
  appsManage: "apps.manage",
  usersView: "users.view",
  usersManage: "users.manage",
  usersSessionsManage: "users.manage",
  rolesView: "platform.view",
  rolesManage: "roles.manage",
  domainsView: "tenants.view",
  domainsManage: "tenants.manage",
  plansView: "subscriptions.view",
  plansManage: "subscriptions.manage",
  subscriptionsView: "subscriptions.view",
  subscriptionsManage: "subscriptions.manage",
  invoicesView: "billing.view",
  financeView: "billing.view",
  financeManage: "billing.manage",
  transactionsView: "billing.view",
  transactionsManage: "billing.manage",
  couponsView: "billing.view",
  couponsManage: "billing.manage",
  paymentsView: "operations.view",
  paymentsManage: "operations.manage",
  templatesView: "templates.view",
  templatesManage: "templates.manage",
  componentsView: "templates.view",
  componentsManage: "templates.manage",
  featureFlagsView: "flags.view",
  featureFlagsManage: "flags.manage",
  ticketsView: "tickets.view",
  ticketsManage: "tickets.manage",
  announcementsView: "announcements.view",
  announcementsManage: "announcements.manage",
  supportAccessView: "support.access",
  supportAccessManage: "support.access",
  supportAccessWrite: "support.write",
  systemHealthView: "system.health.view",
  resourceUsageView: "operations.view",
  resourceUsageManage: "operations.manage",
  auditLogsView: "audit.view",
  securityView: "users.view",
  securityManage: "users.manage",
  backupsView: "backups.view",
  backupsManage: "backups.manage",
  settingsView: "settings.view",
  settingsManage: "settings.manage",
} as const;

export type SuperAdminPermission = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

export const ALL_PERMISSIONS: SuperAdminPermission[] = [...new Set(Object.values(PERMISSIONS))];

/** Quyền của `platform_viewer` (chỉ đọc) theo config backend. */
export const READ_ONLY_PERMISSIONS: SuperAdminPermission[] = ALL_PERMISSIONS.filter(
  (p) => p.endsWith(".view") && p !== PERMISSIONS.appsView,
);

/** Nhãn quyền theo đúng mô tả trong `config/platform_rbac.php`. */
export const BACKEND_PERMISSION_LABELS: Record<string, string> = {
  "platform.view": "Xem tổng quan nền tảng",
  "tenants.view": "Xem shop",
  "tenants.manage": "Tạo/sửa trạng thái shop, domain, chuyển chủ",
  "apps.view": "Xem ứng dụng OAuth",
  "apps.manage": "Tạo, sửa, xóa ứng dụng OAuth",
  "subscriptions.view": "Xem gói và đăng ký",
  "subscriptions.manage": "Quản lý gói và đăng ký",
  "billing.view": "Xem hóa đơn, giao dịch, mã giảm giá",
  "billing.manage": "Thanh toán sandbox, hoàn phí, quản lý mã giảm giá",
  "users.view": "Xem tài khoản nền tảng",
  "users.manage": "Khóa/mở, xác minh, thu hồi phiên",
  "roles.manage": "Gán vai trò nền tảng",
  "audit.view": "Xem nhật ký thao tác",
  "settings.view": "Xem cấu hình nền tảng",
  "settings.manage": "Sửa cấu hình nền tảng",
  "operations.view": "Xem tài nguyên và giám sát",
  "operations.manage": "Ghi tài nguyên/giám sát",
  "templates.view": "Xem thư viện mẫu",
  "templates.manage": "Xuất bản/ẩn mẫu và component",
  "tickets.view": "Xem ticket hỗ trợ",
  "tickets.manage": "Xử lý ticket hỗ trợ",
  "announcements.view": "Xem thông báo",
  "announcements.manage": "Tạo/phát/thu hồi thông báo",
  "flags.view": "Xem feature flags",
  "flags.manage": "Quản lý feature flags",
  "system.health.view": "Xem tình trạng hệ thống",
  "backups.view": "Xem backup",
  "backups.manage": "Tạo backup và diễn tập phục hồi",
  "support.access": "Truy cập hỗ trợ chỉ đọc dưới danh nghĩa shop",
  "support.write": "Cho phép ghi trong phiên truy cập hỗ trợ",
};

export const PERMISSION_GROUP_LABELS: Record<string, string> = {
  platform: "Tổng quan nền tảng",
  tenants: "Cửa hàng & tên miền",
  apps: "Ứng dụng",
  subscriptions: "Gói cước & đăng ký",
  billing: "Hóa đơn & thanh toán",
  users: "Tài khoản",
  roles: "Vai trò",
  audit: "Nhật ký kiểm toán",
  settings: "Cài đặt",
  operations: "Vận hành & giám sát",
  templates: "Website Builder",
  tickets: "Hỗ trợ",
  announcements: "Thông báo",
  flags: "Cờ tính năng",
  system: "Sức khỏe hệ thống",
  backups: "Sao lưu",
  support: "Truy cập hỗ trợ",
};

export const describePermission = (key: string): { group: string; label: string } => {
  const [resource] = key.split(".");
  return {
    group: PERMISSION_GROUP_LABELS[resource] ?? resource,
    label: BACKEND_PERMISSION_LABELS[key] ?? key,
  };
};

/** Wildcard matching: backend có thể trả `*`, `tenants.*` hoặc `.view`. */
export const permissionMatches = (granted: string, required: string): boolean => {
  if (granted === "*" || granted === required) return true;
  if (granted.endsWith("*")) return required.startsWith(granted.slice(0, -1));
  if (granted.startsWith(".")) return required.endsWith(granted);
  return false;
};

export const hasPermission = (
  granted: readonly string[],
  required: string | readonly string[],
  mode: "all" | "any" = "any",
): boolean => {
  const requirements = typeof required === "string" ? [required] : [...required];
  if (requirements.length === 0) return true;
  const check = (need: string) => granted.some((g) => permissionMatches(g, need));
  return mode === "all" ? requirements.every(check) : requirements.some(check);
};

export type SupportAccessSession = {
  id: string | number;
  tenant_id?: string | null;
  tenant_name?: string | null;
  reason?: string | null;
  mode?: string | null;
  read_only?: boolean | null;
  expires_at?: string | null;
  started_at?: string | null;
  ended_at?: string | null;
  revoked_at?: string | null;
  actions_count?: number | null;
  active?: boolean | null;
  is_active?: boolean | null;
};

export type SuperAdminUser = {
  id?: string | number;
  name?: string | null;
  email?: string | null;
  is_super_admin?: boolean;
  is_platform_user?: boolean;
  platform_role?: string | null;
};

export type SuperAdminAccessPayload = {
  role?: string | null;
  role_label?: string | null;
  permissions?: string[] | Array<{ key?: string; name?: string }> | null;
  wildcard?: boolean | null;
  is_super_admin?: boolean;
  is_platform_user?: boolean;
  platform_role?: string | null;
  roles_grantable?: string[] | null;
  user?: SuperAdminUser | null;
  support_access?: SupportAccessSession | null;
};

/** Chuẩn hoá danh sách quyền từ API (chuỗi hoặc object). */
export const normalizePermissions = (value: SuperAdminAccessPayload["permissions"]): string[] => {
  if (!Array.isArray(value)) return [];
  const result: string[] = [];
  for (const item of value) {
    if (typeof item === "string" && item.trim()) result.push(item.trim());
    else if (item && typeof item === "object") {
      const candidate = (item as { key?: unknown; name?: unknown }).key ?? (item as { name?: unknown }).name;
      if (typeof candidate === "string" && candidate.trim()) result.push(candidate.trim());
    }
  }
  return [...new Set(result)];
};

export const ROLE_LABELS: Record<string, string> = {
  super_admin: "Quản trị viên tối cao",
  platform_admin: "Quản trị viên nền tảng",
  platform_viewer: "Chỉ đọc",
  platform_finance: "Tài chính",
  platform_ops: "Vận hành",
  platform_support: "Hỗ trợ",
};

/**
 * Bản sao của `config/platform_rbac.php` dùng cho fallback `/auth/me` khi
 * backend cũ chưa có `/superadmin/access-context`. Backend vẫn là lớp quyết
 * định cuối cùng; đây chỉ là mapping hiển thị/khóa UI theo vai trò nền tảng.
 */
export const ROLE_PERMISSIONS: Record<string, readonly string[]> = {
  super_admin: ["*"],
  platform_admin: [
    "platform.view",
    "tenants.view",
    "tenants.manage",
    "subscriptions.view",
    "subscriptions.manage",
    "billing.view",
    "billing.manage",
    "users.view",
    "users.manage",
    "audit.view",
    "settings.view",
    "settings.manage",
    "operations.view",
    "operations.manage",
    "templates.view",
    "templates.manage",
    "tickets.view",
    "tickets.manage",
    "announcements.view",
    "announcements.manage",
    "flags.view",
    "flags.manage",
    "system.health.view",
    "backups.view",
    "backups.manage",
    "support.access",
  ],
  platform_viewer: [
    "platform.view",
    "tenants.view",
    "subscriptions.view",
    "billing.view",
    "users.view",
    "audit.view",
    "settings.view",
    "operations.view",
    "templates.view",
    "tickets.view",
    "announcements.view",
    "flags.view",
    "system.health.view",
    "backups.view",
  ],
  platform_finance: [
    "platform.view",
    "tenants.view",
    "subscriptions.view",
    "billing.view",
    "billing.manage",
    "audit.view",
  ],
  platform_ops: [
    "platform.view",
    "tenants.view",
    "operations.view",
    "operations.manage",
    "templates.view",
    "templates.manage",
    "tickets.view",
    "tickets.manage",
    "announcements.view",
    "announcements.manage",
    "flags.view",
    "flags.manage",
    "settings.view",
    "settings.manage",
    "system.health.view",
    "backups.view",
    "backups.manage",
    "audit.view",
  ],
  platform_support: [
    "platform.view",
    "tenants.view",
    "users.view",
    "tickets.view",
    "tickets.manage",
    "support.access",
    "audit.view",
  ],
};

export const permissionsForRole = (role?: string | null): string[] => {
  if (!role) return [];
  const permissions = ROLE_PERMISSIONS[role];
  return permissions ? [...permissions] : [];
};

export const ROLE_OPTIONS = Object.entries(ROLE_LABELS).map(([value, label]) => ({
  value,
  label,
}));
