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
  const data = unwrapData<AccessContextResponse | undefined>(query.data);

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
