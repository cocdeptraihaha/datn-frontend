export type SupportSession = {
  id: string | number;
  platform_user_id?: string | number | null;
  tenant_id?: string | null;
  reason?: string | null;
  read_only?: boolean | null;
  expires_at?: string | null;
  ended_at?: string | null;
  revoked_at?: string | null;
  actions_count?: number | null;
  active?: boolean | null;
  created_at?: string | null;
};

export type SupportTenantOption = {
  id: string;
  store_name?: string | null;
  data?: { store_name?: string | null } | null;
  domains?: Array<{ domain?: string | null }> | null;
};

export const supportAccessDateTime = (value?: string | null): string => {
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

export const isSupportSessionActive = (session: SupportSession): boolean =>
  typeof session.active === "boolean" ? session.active : !session.ended_at && !session.revoked_at;

export const supportWorkspaceHref = (sessionId: string | number) =>
  `/superadmin/support-access/${encodeURIComponent(String(sessionId))}`;
