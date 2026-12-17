import axios, { isCancel } from "axios";
import { attachNetworkRetry } from "@/lib/axiosRetry";
import { notifyStorefrontSuspensionFromError } from "@/lib/storefront-suspension";

// Lỗi HTTP chỉ hiện toast, vẫn cần log đầy đủ để debug.
const logRequestError = (source: string, error: unknown) => {
  if (isCancel(error)) return;

  const err = error as {
    config?: { method?: string; baseURL?: string; url?: string };
    response?: { status?: number; data?: unknown };
    message?: string;
  };
  console.error(
    `[${source}]`,
    String(err.config?.method ?? "?").toUpperCase(),
    `${err.config?.baseURL ?? ""}${err.config?.url ?? ""}`,
    err.response?.status ?? "NETWORK_ERROR",
    err.response?.data ?? err.message,
  );
};

// Selected store for merchant admin requests made from the root host.
export const TENANT_ID_KEY = "tenant_id";

export const getRootDomain = () =>
  process.env.NEXT_PUBLIC_ROOT_DOMAIN || "localhost";

export const getPlatformHost = () =>
  process.env.NEXT_PUBLIC_PLATFORM_DOMAIN || `platform.${getRootDomain()}`;

// Check if currently visiting a tenant storefront subdomain (e.g. store1.localhost:3000)
export const isTenantHost = () => {
  if (typeof window === "undefined") return false;
  const hostname = window.location.hostname;
  const rootDomain = getRootDomain();

  if (hostname === "127.0.0.1") return false;
  if (
    hostname === rootDomain ||
    hostname === `www.${rootDomain}` ||
    hostname === getPlatformHost()
  ) {
    return false;
  }

  return hostname.endsWith(`.${rootDomain}`);
};

export const isPlatformHost = () => {
  if (typeof window === "undefined") return false;

  return window.location.hostname === getPlatformHost();
};

// API base URL comes from NEXT_PUBLIC_API_BASE_URL (e.g. https://example.com/api).
// Local dev fallback keeps the monorepo working without extra env setup.
const configuredApiBaseUrl = process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000/api";

// On the platform host, a loopback API hostname would make the browser send the
// request to the local machine instead of the platform host the backend checks.
// Only rewrite the hostname; everything else stays exactly as configured.
export const getApiBaseUrl = () => {
  if (typeof window === "undefined") return configuredApiBaseUrl;
  if (!isPlatformHost()) return configuredApiBaseUrl;
  if (!window.location.hostname.endsWith(".localhost")) return configuredApiBaseUrl;
  if (
    !configuredApiBaseUrl.startsWith("http://") &&
    !configuredApiBaseUrl.startsWith("https://")
  ) {
    return configuredApiBaseUrl;
  }

  try {
    const url = new URL(configuredApiBaseUrl);
    if (url.hostname !== "localhost" && url.hostname !== "127.0.0.1") {
      return configuredApiBaseUrl;
    }
    url.hostname = getPlatformHost();
    return url.toString();
  } catch {
    return configuredApiBaseUrl;
  }
};

/** Hostname of the storefront the browser is on, used by the backend to pick a tenant. */
export const getRequestedTenantHost = (): string | null =>
  typeof window === "undefined" ? null : window.location.hostname || null;

export const getCartSessionId = (): string => {
  if (typeof window === "undefined") return "";
  let sessionId = localStorage.getItem("cart_session_id");
  if (!sessionId) {
    sessionId = "cart_" + Math.random().toString(36).substring(2, 15) + Date.now().toString(36);
    localStorage.setItem("cart_session_id", sessionId);
  }
  return sessionId;
};

const api = axios.create({
  baseURL: configuredApiBaseUrl,
  headers: {
    "Content-Type": "application/json",
    Accept: "application/json",
  },
});

attachNetworkRetry(api);

api.interceptors.request.use((config) => {
  if (typeof window !== "undefined") {
    // 1. Base URL stays env-driven; the tenant is selected by a header instead
    // of rewriting the host into the URL.
    config.baseURL = getApiBaseUrl();
    const tenantHost = getRequestedTenantHost();
    if (tenantHost) {
      config.headers["X-Tenant-Host"] = tenantHost;
    }

    // 2. Attach cart session id unless the caller passed an explicit one
    // (buy-now uses a throwaway session and must not touch the shopper's cart).
    const cartSessionId = getCartSessionId();
    if (cartSessionId && !config.headers["X-Cart-Session"]) {
      config.headers["X-Cart-Session"] = cartSessionId;
    }

    // 3. Attach auth token, except for checkout: the checkout mutation uses the
    // customer client when signed in, and guest checkout must not send a
    // merchant admin token.
    const isCheckoutRequest = (config.url ?? "") === "/checkout";
    const token = localStorage.getItem("access_token");
    if (token && !isCheckoutRequest) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    // 4. Merchant admin on the root host selects the store explicitly.
    if ((config.url ?? "").startsWith("/admin")) {
      const tenantId = localStorage.getItem(TENANT_ID_KEY);
      if (tenantId && !config.headers.has("X-Tenant-Id")) {
        config.headers["X-Tenant-Id"] = tenantId;
      }
    }
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    notifyStorefrontSuspensionFromError(error);
    const pathname = typeof window === "undefined" ? "" : window.location.pathname;
    const isMerchantAdminPage = pathname === "/admin" || pathname.startsWith("/admin/");
    const isSuperAdminPage = isPlatformHost() && (pathname === "/superadmin" || pathname.startsWith("/superadmin/"));

    // Logout already handles redirecting even when the session has expired.
    if (
      error.response?.status === 401 &&
      !error.config?.url?.includes("/auth/logout") &&
      (isMerchantAdminPage || isSuperAdminPage)
    ) {
      localStorage.removeItem("access_token");
      localStorage.removeItem(TENANT_ID_KEY);
      window.location.replace("/auth/login");
      return Promise.reject(error);
    }

    logRequestError("api", error);
    return Promise.reject(error);
  }
);

// Interceptor của instance `api` không áp dụng cho các trang gọi `axios` trực tiếp (auth).
attachNetworkRetry(axios);
axios.interceptors.response.use(
  (response) => response,
  (error) => {
    logRequestError("axios", error);
    return Promise.reject(error);
  },
);

export default api;
