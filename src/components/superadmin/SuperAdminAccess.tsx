"use client";

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import api from "@/lib/api";
import { unwrapData } from "@/lib/apiEnvelope";
import {
  ALL_PERMISSIONS,
  ROLE_LABELS,
  hasPermission,
  normalizePermissions,
  permissionsForRole,
  type SuperAdminAccessPayload,
  type SupportAccessSession,
} from "@/lib/superadmin/contract";
import { isApiUnavailable } from "@/lib/superadmin/api";

export type SuperAdminAccessState = {
  role: string | null;
  roleLabel: string;
  permissions: string[];
  grantableRoles: string[];
  user: SuperAdminAccessPayload["user"] | null;
  supportAccess: SupportAccessSession | null;
  isLegacyFallback: boolean;
  apiAvailable: boolean;
  error: unknown;
};

type SuperAdminAccessContextValue = SuperAdminAccessState & {
  isLoading: boolean;
  isError: boolean;
  can: (permission: string | readonly string[], mode?: "all" | "any") => boolean;
  canAny: (...permissions: string[]) => boolean;
  refresh: () => void;
  clearSupportAccess: (endedSessionId: string | number) => void;
};

const SuperAdminAccessContext = createContext<SuperAdminAccessContextValue | null>(null);

const emptyState: SuperAdminAccessState = {
  role: null,
  roleLabel: "Đang tải",
  permissions: [],
  grantableRoles: [],
  user: null,
  supportAccess: null,
  isLegacyFallback: false,
  apiAvailable: false,
  error: null,
};

const fetchAccessState = async (): Promise<SuperAdminAccessState> => {
  try {
    const payload = unwrapData<SuperAdminAccessPayload | null>(
      (await api.get("/superadmin/access-context")).data,
    );
    const raw = payload ?? {};
    const permissionsField = raw.permissions;
    const role = raw.role ?? raw.user?.platform_role ?? null;
    const normalized = normalizePermissions(permissionsField);
    const permissions = raw.wildcard
      ? ["*"]
      : permissionsField === undefined || permissionsField === null
        ? raw.is_super_admin || raw.user?.is_super_admin
          ? [...ALL_PERMISSIONS]
          : permissionsForRole(role)
        : normalized;

    return {
      role,
      roleLabel: raw.role_label?.trim() || (role ? (ROLE_LABELS[role] ?? role) : "Quản trị viên"),
      permissions,
      grantableRoles: Array.isArray(raw.roles_grantable)
        ? raw.roles_grantable.filter((item): item is string => typeof item === "string")
        : [],
      user: raw.user ?? null,
      supportAccess: raw.support_access ?? null,
      isLegacyFallback: false,
      apiAvailable: true,
      error: null,
    };
  } catch (accessError) {
    if (!isApiUnavailable(accessError)) throw accessError;

    try {
      const me = unwrapData<SuperAdminAccessPayload | null>((await api.get("/auth/me")).data);
      const isSuperAdmin = Boolean(me?.is_super_admin);
      const role = isSuperAdmin
        ? "super_admin"
        : typeof me?.platform_role === "string" && me.platform_role.trim()
          ? me.platform_role.trim()
          : null;
      const isPlatformUser = Boolean(isSuperAdmin || me?.is_platform_user || role);
      const permissions = isSuperAdmin ? [...ALL_PERMISSIONS] : permissionsForRole(role);
      return {
        role,
        roleLabel: isSuperAdmin
          ? "Quản trị viên nền tảng"
          : role
            ? (ROLE_LABELS[role] ?? role)
            : isPlatformUser
              ? "Tài khoản nền tảng"
              : "Không có quyền",
        permissions,
        grantableRoles: isSuperAdmin ? [...Object.keys(ROLE_LABELS)] : [],
        user: me,
        supportAccess: null,
        isLegacyFallback: true,
        apiAvailable: false,
        error: null,
      };
    } catch (meError) {
      throw meError;
    }
  }
};

export function SuperAdminAccessProvider({
  children,
  initialAccess,
}: {
  children: ReactNode;
  initialAccess?: SuperAdminAccessState;
}) {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: ["superadmin", "access-context"],
    queryFn: fetchAccessState,
    enabled: !initialAccess,
    staleTime: 5 * 60 * 1000,
    retry: false,
  });

  const state = initialAccess ?? query.data ?? emptyState;
  const [ignoredSupportAccessIds, setIgnoredSupportAccessIds] = useState<Array<string | number>>([]);
  const supportAccess =
    state.supportAccess &&
    ignoredSupportAccessIds.some(
      (id) => String(id) === String(state.supportAccess?.id),
    )
      ? null
      : state.supportAccess;
  const isLoading = !initialAccess && query.isLoading;
  const isError = !initialAccess && query.isError;

  const refresh = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: ["superadmin", "access-context"] });
  }, [queryClient]);

  const clearSupportAccess = useCallback(
    (endedSessionId: string | number) => {
      const endedKey = String(endedSessionId);
      setIgnoredSupportAccessIds((ids) =>
        ids.some((id) => String(id) === endedKey) ? ids : [...ids, endedSessionId],
      );
      queryClient.removeQueries({
        queryKey: ["superadmin", "support-access", "workspace", endedKey],
      });
      void queryClient.invalidateQueries({
        queryKey: ["superadmin", "support-access"],
        predicate: (query) =>
          query.queryKey.length === 3 &&
          query.queryKey[0] === "superadmin" &&
          query.queryKey[1] === "support-access",
      });
      queryClient.setQueryData<SuperAdminAccessState>(
        ["superadmin", "access-context"],
        (current) =>
          current &&
          current.supportAccess &&
          String(current.supportAccess.id) === endedKey
            ? { ...current, supportAccess: null }
            : current,
      );
      void queryClient.invalidateQueries({ queryKey: ["superadmin", "access-context"] });
    },
    [queryClient],
  );

  const value = useMemo<SuperAdminAccessContextValue>(() => {
    const can: SuperAdminAccessContextValue["can"] = (permission, mode = "any") => {
      if (isLoading) {
        const requirements = typeof permission === "string" ? [permission] : [...permission];
        return requirements.every((p) => p.endsWith(".view")) && mode === "all"
          ? true
          : requirements.some((p) => p.endsWith(".view"));
      }
      return hasPermission(state.permissions, permission, mode);
    };
    return {
      ...state,
      supportAccess,
      error: state.error ?? (isError ? query.error : null),
      isLoading,
      isError,
      can,
      canAny: (...permissions: string[]) => can(permissions, "any"),
      refresh,
      clearSupportAccess,
    };
  }, [state, supportAccess, isLoading, isError, query.error, refresh, clearSupportAccess]);

  return (
    <SuperAdminAccessContext.Provider value={value}>{children}</SuperAdminAccessContext.Provider>
  );
}

export function useSuperAdminAccess(): SuperAdminAccessContextValue {
  const context = useContext(SuperAdminAccessContext);
  if (!context) {
    throw new Error("useSuperAdminAccess phải nằm trong SuperAdminAccessProvider");
  }
  return context;
}
