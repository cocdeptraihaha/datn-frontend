"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import api, { TENANT_ID_KEY } from "@/lib/api";

type TenantRole = "owner" | "admin" | "staff" | string;
type AdminAccessContextValue = {
  role: TenantRole | null;
  permissions: string[];
  tenantName: string | null;
  domain: string | null;
  loading: boolean;
  can: (permission: string) => boolean;
};

type AccessContextResponse = {
  tenant?: string;
  name?: string;
  domain?: string;
  role?: TenantRole;
  permissions?: string[];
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
  const [role, setRole] = useState<TenantRole | null>(null);
  const [permissions, setPermissions] = useState<string[]>([]);
  const [tenantName, setTenantName] = useState<string | null>(null);
  const [domain, setDomain] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    const loadContext = async () => {
      try {
        // The endpoint runs in tenant context and is the server-side source of
        // truth for the current membership, role and permissions.
        const response = await api.get<AccessContextResponse>("/admin/access-context");
        if (active) {
          setRole(response.data.role ?? null);
          setPermissions(Array.isArray(response.data.permissions) ? response.data.permissions : []);
          setTenantName(response.data.name ?? null);
          setDomain(response.data.domain ?? null);
          rememberTenant(response.data.tenant);
        }
      } catch {
        if (active) {
          setRole(null);
          setPermissions([]);
          setTenantName(null);
          setDomain(null);
          rememberTenant();
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    loadContext();

    return () => {
      active = false;
    };
  }, []);

  const can = useCallback(
    (permission: string) => permissions.includes("*") || permissions.includes(permission),
    [permissions],
  );

  const value = useMemo(
    () => ({ role, permissions, tenantName, domain, loading, can }),
    [role, permissions, tenantName, domain, loading, can],
  );

  return <AdminAccessContext.Provider value={value}>{children}</AdminAccessContext.Provider>;
}

export function useAdminAccess() {
  const context = useContext(AdminAccessContext);
  if (!context) throw new Error("useAdminAccess must be used within AdminAccessProvider");

  return context;
}
