import { ROLE_LABELS } from "@/lib/superadmin/contract";

export type UserMembership = {
  tenant_id?: string;
  tenant_name?: string | null;
  tenant_status?: string | null;
  role?: string | null;
  created_at?: string | null;
};

export type UserSession = {
  id: string | number;
  name?: string | null;
  abilities?: string[] | null;
  last_used_at?: string | null;
  created_at?: string | null;
};

export type UserDetail = {
  id: string | number;
  name?: string | null;
  email?: string | null;
  email_verified_at?: string | null;
  is_super_admin?: boolean;
  platform_role?: string | null;
  effective_platform_role?: string | null;
  locked_at?: string | null;
  locked_reason?: string | null;
  is_locked?: boolean | null;
  failed_login_attempts?: number | null;
  last_login_at?: string | null;
  last_login_ip?: string | null;
  created_at?: string | null;
  memberships?: UserMembership[] | null;
  sessions?: UserSession[] | null;
};

export type RolesPayload = {
  roles?: Array<{ name: string; permissions: string[] }>;
  permissions?: Record<string, string>;
};

export type LoginAttempt = {
  id: string | number;
  email?: string | null;
  ip?: string | null;
  outcome?: string | null;
  failure_reason?: string | null;
  user_agent?: string | null;
  created_at?: string | null;
};

export const MAX_LOGIN_ATTEMPTS = 10;

export const detailDateTime = (value?: string | null): string => {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

export const roleLabel = (role?: string | null): string =>
  role ? (ROLE_LABELS[role] ?? role) : "Chưa gán";
