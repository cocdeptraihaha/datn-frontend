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

type AuthMeResponse = {
  user?: {
    tenants?: Array<{ id?: string; pivot?: { role?: TenantRole }; role?: TenantRole }>;
    permissions?: string[];
    tenant_role?: TenantRole;
  };
  permissions?: string[];
  role?: TenantRole;
};

const STAFF_VISIBLE_PERMISSIONS = [
  "categories.view",
  "attributes.view",
  "products.view",
  "reviews.view",
  "orders.view",
  "media.view",
];

const AdminAccessContext = createContext<AdminAccessContextValue | null>(null);

export function AdminAccessProvider({ children }: { children: React.ReactNode }) {
  const [role, setRole] = useState<TenantRole | null>(null);
  const [permissions, setPermissions] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const loadContext = async () => {
      try {
        const [authResponse, tenantResponse] = await Promise.all([
          api.get<AuthMeResponse>("/auth/me"),
          api.get<{ tenant?: string; tenant_id?: string }>("/tenant-info"),
        ]);
        const payload = authResponse.data;
        const tenantId =
          tenantResponse.data.tenant ?? tenantResponse.data.tenant_id;
        const tenant = payload.user?.tenants?.find((item) => item.id === tenantId);
        const resolvedRole = tenant?.pivot?.role ?? tenant?.role ?? payload.user?.tenant_role ?? payload.role ?? null;
        const apiPermissions = payload.permissions ?? payload.user?.permissions;
        const resolvedPermissions = Array.isArray(apiPermissions)
          ? apiPermissions
          : resolvedRole === "staff" ? STAFF_VISIBLE_PERMISSIONS : [];
        if (active) {
          setRole(resolvedRole);
          setPermissions(Array.isArray(resolvedPermissions) ? resolvedPermissions : []);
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
    return () => { active = false; };
  }, []);

  const can = useCallback((permission: string) => {
    if (permissions.includes("*")) return true;
    if (permissions.includes(permission)) return true;
    // Existing API supports owner/admin roles only and has no permission payload yet.
    // Preserve its current behavior while failing closed for staff until backend permissions exist.
    return (role === "owner" || role === "admin") && permissions.length === 0;
  }, [permissions, role]);

  const value = useMemo(() => ({ role, permissions, loading, can }), [role, permissions, loading, can]);
  return <AdminAccessContext.Provider value={value}>{children}</AdminAccessContext.Provider>;
}

export function useAdminAccess() {
  const context = useContext(AdminAccessContext);
  if (!context) throw new Error("useAdminAccess must be used within AdminAccessProvider");
  return context;
}
