export type DomainItem = {
  id: string | number;
  tenant_id?: string | null;
  domain?: string | null;
  kind?: string | null;
  status?: string | null;
  verification_token?: string | null;
  ssl_status?: string | null;
  ssl_error?: string | null;
  verified_at?: string | null;
  created_at?: string | null;
  tenant?: { id?: string; name?: string | null; status?: string | null } | null;
};

export type TenantOption = {
  id: string;
  store_name?: string | null;
  data?: { store_name?: string | null } | null;
};

export type DomainAction = { kind: "verify" | "check-ssl" | "delete"; domain: DomainItem };

export const domainDateTime = (value?: string | null): string => {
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

export const domainKindLabel = (kind?: string | null): string =>
  kind === "custom" ? "Custom domain" : kind === "subdomain" ? "Subdomain" : kind || "—";
