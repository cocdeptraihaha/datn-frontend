import { getPlatformHost, getRootDomain, isPlatformHost } from "@/lib/api";
import {
  readRememberedTenant,
  resolveActiveTenantId,
  writeRememberedTenant,
} from "@/lib/useStoreStatus";

export type LoginUser = {
  is_super_admin?: boolean;
  is_platform_user?: boolean;
  platform_role?: string | null;
  tenants?: Array<{
    id?: string;
    domains?: Array<{ domain?: string }>;
  }>;
};

export type AdminDestination = {
  url: string;
  message?: string;
};

export const isPlatformAccount = (user: LoginUser): boolean =>
  Boolean(
    user.is_platform_user ||
      user.is_super_admin ||
      (typeof user.platform_role === "string" && user.platform_role.trim().length > 0),
  );

export const adminDestination = (user: LoginUser): AdminDestination => {
  const port = window.location.port ? `:${window.location.port}` : "";
  const originFor = (hostname: string) =>
    `${window.location.protocol}//${hostname}${port}`;
  const onPlatform = isPlatformHost();
  const tenants = user.tenants ?? [];

  if (isPlatformAccount(user)) {
    writeRememberedTenant(null);

    if (onPlatform) return { url: "/superadmin" };

    localStorage.removeItem("access_token");

    return {
      url: `${originFor(getPlatformHost())}/auth/login?switch=1`,
      message: "Vui lòng đăng nhập tài khoản nền tảng tại platform.",
    };
  }

  if (onPlatform) {
    localStorage.removeItem("access_token");
    writeRememberedTenant(null);

    return {
      url: `${originFor(getRootDomain())}/auth/login?switch=1`,
      message: "Tài khoản cửa hàng đăng nhập tại domain gốc.",
    };
  }

  writeRememberedTenant(resolveActiveTenantId(tenants, readRememberedTenant()));

  if (tenants.length > 1) {
    return { url: "/admin/select-store" };
  }

  if (tenants.length === 0) {
    return { url: "/onboarding" };
  }

  return { url: "/admin" };
};
