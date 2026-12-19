"use client";

import { useEffect, useMemo } from "react";
import { isTenantHost, TENANT_ID_KEY } from "@/lib/api";
import { unwrapData } from "@/lib/apiEnvelope";
import { useAuthMeQuery } from "@/lib/auth-queries";

export type StoreStatus = "loading" | "has-store" | "no-store" | "no-access";

type TenantSummary = {
  id?: string;
  domains?: Array<{ domain?: string }>;
};

export function belongsToCurrentHost(
  tenants: TenantSummary[],
  hostname: string,
): boolean {
  const subdomain = hostname.split(".")[0];

  return tenants.some((tenant) => {
    if (!tenant) return false;
    if (tenant.id && tenant.id === subdomain) return true;

    return Array.isArray(tenant.domains)
      ? tenant.domains.some((domain) => domain?.domain === hostname)
      : false;
  });
}

export const readRememberedTenant = (): string | null => {
  try {
    if (typeof window === "undefined") return null;
    return window.localStorage.getItem(TENANT_ID_KEY);
  } catch {
    return null;
  }
};

export const writeRememberedTenant = (tenantId: string | null): void => {
  try {
    if (typeof window === "undefined") return;
    if (tenantId) {
      window.localStorage.setItem(TENANT_ID_KEY, tenantId);
    } else {
      window.localStorage.removeItem(TENANT_ID_KEY);
    }
  } catch {
  }
};

export const resolveActiveTenantId = (
  tenants: TenantSummary[],
  remembered: string | null,
): string | null => {
  const ids = tenants
    .map((tenant) => tenant?.id)
    .filter((id): id is string => Boolean(id));

  if (remembered && ids.includes(remembered)) return remembered;
  if (ids.length === 1) return ids[0];

  return null;
};

const tenantsOf = (data: unknown): TenantSummary[] | null => {
  const raw = unwrapData<{ tenants?: unknown }>(data)?.tenants;
  return Array.isArray(raw) ? (raw as TenantSummary[]) : null;
};

export function useStoreStatus(): StoreStatus {
  const { data, isLoading, isError } = useAuthMeQuery();

  useEffect(() => {
    if (isLoading || isError) return;

    const tenants = tenantsOf(data);
    if (!tenants) return;
    if (isTenantHost()) return;

    // Admin APIs run on the root host and select the store by tenant ID. Keep
    // the shop the user actually picked, fall back to the only membership when
    // there is one, and drop a stale id so a revoked X-Tenant-Id is not sent.
    writeRememberedTenant(resolveActiveTenantId(tenants, readRememberedTenant()));
  }, [data, isLoading, isError]);

  return useMemo<StoreStatus>(() => {
    if (isLoading) return "loading";
    if (isError) return "has-store";

    const tenants = tenantsOf(data);
    if (!tenants) return "has-store";

    if (isTenantHost()) {
      return belongsToCurrentHost(tenants, window.location.hostname)
        ? "has-store"
        : "no-access";
    }

    return tenants.length === 0 ? "no-store" : "has-store";
  }, [data, isLoading, isError]);
}
