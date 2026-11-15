"use client";

import { useEffect, useState } from "react";
import api, { isTenantHost, TENANT_API_HOST_KEY } from "@/lib/api";

export type StoreStatus = "loading" | "has-store" | "no-store" | "no-access";

type TenantSummary = {
  id?: string;
  domains?: Array<{ domain?: string }>;
};

const getCentralDomain = () =>
  process.env.NEXT_PUBLIC_ROOT_DOMAIN || "localhost";

/**
 * Kiểm tra tài khoản hiện tại có phải thành viên của tenant trên host hiện tại
 * không. Trên subdomain của cửa hàng, host đã resolve ra tenant, nhưng người
 * dùng đang đăng nhập có thể không thuộc cửa hàng đó (ví dụ đăng nhập nhầm
 * trên subdomain).
 */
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

/**
 * Kiểm tra người dùng hiện tại đã có cửa hàng (tenant) chưa.
 *
 * - Trên subdomain của cửa hàng: xác minh tài khoản đang đăng nhập là thành
 *   viên của cửa hàng đó, tránh gọi API admin của tenant và nhận 403.
 * - Trên host trung tâm: ghi nhớ subdomain của cửa hàng để các API admin gọi
 *   đúng tenant.
 * - Nếu không kiểm tra được (lỗi mạng...) thì trả về "has-store" để các trang
 *   tự xử lý như trước đây, tránh chặn nhầm.
 */
export function useStoreStatus(): StoreStatus {
  const [status, setStatus] = useState<StoreStatus>("loading");

  useEffect(() => {
    let active = true;

    const checkStore = async () => {
      const onTenantHost = isTenantHost();

      try {
        const res = await api.get("/auth/me");
        if (!active) return;

        const rawTenants = res.data?.user?.tenants;
        const tenants: TenantSummary[] = Array.isArray(rawTenants)
          ? rawTenants
          : [];

        if (onTenantHost) {
          setStatus(
            belongsToCurrentHost(tenants, window.location.hostname)
              ? "has-store"
              : "no-access",
          );
          return;
        }

        if (tenants.length === 0) {
          localStorage.removeItem(TENANT_API_HOST_KEY);
          setStatus("no-store");
          return;
        }

        // Trên host trung tâm (app.localhost) không có tenant context, nên ghi
        // nhớ subdomain của cửa hàng để các API admin gọi đúng tenant.
        const domain =
          tenants[0]?.domains?.[0]?.domain ||
          `${tenants[0]?.id}.${getCentralDomain()}`;
        if (domain) {
          localStorage.setItem(TENANT_API_HOST_KEY, domain);
        }

        setStatus("has-store");
      } catch {
        // Không kiểm tra được thì không chặn trang.
        if (active) setStatus("has-store");
      }
    };

    checkStore();

    return () => {
      active = false;
    };
  }, []);

  return status;
}
