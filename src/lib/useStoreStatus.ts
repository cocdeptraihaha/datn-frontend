"use client";

import { useEffect, useState } from "react";
import api, { isTenantHost, TENANT_API_HOST_KEY } from "@/lib/api";

export type StoreStatus = "loading" | "has-store" | "no-store";

/**
 * Kiểm tra người dùng hiện tại đã có cửa hàng (tenant) chưa.
 *
 * - Trên subdomain của cửa hàng thì cửa hàng luôn tồn tại (domain đã được
 *   resolve từ trước), nên không cần gọi API.
 * - Nếu không kiểm tra được (chưa đăng nhập, lỗi mạng...) thì trả về
 *   "has-store" để các trang tự xử lý như trước đây, tránh chặn nhầm.
 */
export function useStoreStatus(): StoreStatus {
  const [status, setStatus] = useState<StoreStatus>("loading");

  useEffect(() => {
    let active = true;

    const checkStore = async () => {
      if (isTenantHost()) {
        if (active) setStatus("has-store");
        return;
      }

      try {
        const res = await api.get("/auth/me");
        if (!active) return;

        const tenants = res.data?.user?.tenants;
        const hasStore = Array.isArray(tenants) && tenants.length > 0;

        if (!hasStore) {
          localStorage.removeItem(TENANT_API_HOST_KEY);
          setStatus("no-store");
          return;
        }

        // Trên host trung tâm (app.localhost) không có tenant context, nên ghi
        // nhớ subdomain của cửa hàng để các API admin gọi đúng tenant.
        if (!isTenantHost()) {
          const domain =
            tenants[0]?.domains?.[0]?.domain ||
            `${tenants[0]?.id}.${process.env.NEXT_PUBLIC_ROOT_DOMAIN || "localhost"}`;
          if (domain) {
            localStorage.setItem(TENANT_API_HOST_KEY, domain);
          }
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
