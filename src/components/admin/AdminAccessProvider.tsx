"use client";

import { createContext, useCallback, useContext, useEffect, useMemo } from "react";
import { TENANT_ID_KEY } from "@/lib/api";
import { unwrapData } from "@/lib/apiEnvelope";
import { useAccessContextQuery } from "@/lib/queries";

type TenantRole = "owner" | "admin" | "staff" | string;

export type AdminStoreOption = {
  id: string;
  name: string;
  domain: string | null;
  role: TenantRole;
};

type AdminAccessContextValue = {
  tenantId: string | null;
  role: TenantRole | null;
  permissions: string[];
  tenantName: string | null;
  domain: string | null;
  stores: AdminStoreOption[];
  loading: boolean;
  refresh: () => void;
  can: (permission: string) => boolean;
};

type AccessContextResponse = {
  tenant?: string;
  name?: string;
  domain?: string;
  role?: TenantRole;
  permissions?: string[];
  stores?: AdminStoreOption[];
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isStringArray = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((item) => typeof item === "string");

/**
 * An access context must carry the authoritative tenant identity and a string
 * permission list. Missing or malformed grants resolve to `undefined` rather
 * than an empty set, so a broken payload cannot read as a borrowed grant.
 */
const isAccessContextBody = (value: unknown): value is AccessContextResponse => {
  if (!isRecord(value)) return false;

  return (
    typeof value.tenant === "string" &&
    value.tenant.length > 0 &&
    isStringArray(value.permissions)
  );
};

/**
 * Authenticated access-context arrives in one of two shapes:
 *   - envelope `{ data: { tenant, ... } }` (local ApiResponse work)
 *   - flat `{ tenant, ... }` (committed controller)
 *
 * The envelope is read with the shared strict `unwrapData`; the flat body is a
 * narrow fallback for the committed controller. Anything else stays undefined.
 */
const readAccessContext = (payload: unknown): AccessContextResponse | undefined => {
  const envelopeBody = unwrapData<unknown>(payload);
  if (isAccessContextBody(envelopeBody)) return envelopeBody;
  if (isAccessContextBody(payload)) return payload;

  return undefined;
};

const rememberTenant = (tenantId?: string) => {
  try {
    if (typeof window === "undefined") return;
    if (tenantId) {
      window.localStorage.setItem(TENANT_ID_KEY, tenantId);
    } else {
      window.localStorage.removeItem(TENANT_ID_KEY);
    }
  } catch {
    // localStorage can be unavailable in private or restricted contexts.
  }
};

const AdminAccessContext = createContext<AdminAccessContextValue | null>(null);

export function AdminAccessProvider({ children }: { children: React.ReactNode }) {
  const query = useAccessContextQuery();
  const data = readAccessContext(query.data);

  const tenantId = data?.tenant ?? null;
  const role = data?.role ?? null;
  const permissions = useMemo(
    () => (Array.isArray(data?.permissions) ? data.permissions : []),
    [data],
  );
  const tenantName = data?.name ?? null;
  const domain = data?.domain ?? null;
  const stores = useMemo(() => (Array.isArray(data?.stores) ? data.stores : []), [data]);

  // Mirror the tenant id for admin requests made from the root host.
  useEffect(() => {
    if (query.isSuccess) {
      rememberTenant(data?.tenant);
    } else if (query.isError) {
      rememberTenant();
    }
  }, [query.isSuccess, query.isError, data]);

  const { refetch } = query;
  const refresh = useCallback(() => {
    void refetch();
  }, [refetch]);

  const can = useCallback(
    (permission: string) => permissions.includes("*") || permissions.includes(permission),
    [permissions],
  );

  const loading = query.isPending || query.isFetching;

  const value = useMemo(
    () => ({ tenantId, role, permissions, tenantName, domain, stores, loading, refresh, can }),
    [tenantId, role, permissions, tenantName, domain, stores, loading, refresh, can],
  );

  return <AdminAccessContext.Provider value={value}>{children}</AdminAccessContext.Provider>;
}

export function useAdminAccess() {
  const context = useContext(AdminAccessContext);
  if (!context) throw new Error("useAdminAccess must be used within AdminAccessProvider");

  return context;
}
