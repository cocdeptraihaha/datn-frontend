"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import api from "@/lib/api";

type TenantRole = "owner" | "admin" | "staff" | string;
type AdminAccessContextValue = {
  role: TenantRole | null;
  permissions: string[];
  loading: boolean;
  can: (permission: string) => boolean;
};

type AccessContextResponse = {
  tenant?: string;
  role?: TenantRole;
  permissions?: string[];
};

const AdminAccessContext = createContext<AdminAccessContextValue | null>(null);

export function AdminAccessProvider({ children }: { children: React.ReactNode }) {
  const [role, setRole] = useState<TenantRole | null>(null);
  const [permissions, setPermissions] = useState<string[]>([]);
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
        }
      } catch {
        if (active) {
          setRole(null);
          setPermissions([]);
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

  const value = useMemo(() => ({ role, permissions, loading, can }), [role, permissions, loading, can]);

  return <AdminAccessContext.Provider value={value}>{children}</AdminAccessContext.Provider>;
}

export function useAdminAccess() {
  const context = useContext(AdminAccessContext);
  if (!context) throw new Error("useAdminAccess must be used within AdminAccessProvider");

  return context;
}
