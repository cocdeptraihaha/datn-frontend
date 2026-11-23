"use client";

import { useEffect, useState } from "react";
import api, { isTenantHost, TENANT_ID_KEY } from "@/lib/api";

export type StoreStatus = "loading" | "has-store" | "no-store" | "no-access";

type TenantSummary = {
  id?: string;
  domains?: Array<{ domain?: string }>;
};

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
 * - Trên host trung tâm: ghi nhớ tenant ID của cửa hàng để các API admin gửi
 *   kèm header X-Tenant-Id.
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

        // A truncated/empty response must not lock the admin out; let the
        // tenant APIs decide. Only an explicit empty list means "no store".
        if (!Array.isArray(rawTenants)) {
          setStatus("has-store");
          return;
        }

        const tenants: TenantSummary[] = rawTenants;

        if (onTenantHost) {
          setStatus(
            belongsToCurrentHost(tenants, window.location.hostname)
              ? "has-store"
              : "no-access",
          );
          return;
        }

        if (tenants.length === 0) {
          localStorage.removeItem(TENANT_ID_KEY);
          setStatus("no-store");
          return;
        }

        // Admin APIs run on the root host and select the store by tenant ID.
        const tenantId = tenants[0]?.id;
        if (tenantId) {
          localStorage.setItem(TENANT_ID_KEY, tenantId);
        } else {
          localStorage.removeItem(TENANT_ID_KEY);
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
