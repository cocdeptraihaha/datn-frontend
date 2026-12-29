import axios, { isCancel } from "axios";
import { attachNetworkRetry } from "@/lib/axiosRetry";
import { notifyStorefrontSuspensionFromError } from "@/lib/storefront-suspension";
import {
  ACCESS_TOKEN_KEY,
  TENANT_ID_KEY,
  expireAdminSession,
  readAccessToken,
  readBearerToken,
} from "@/lib/admin-session";

export { ACCESS_TOKEN_KEY, TENANT_ID_KEY };

const logRequestError = (source: string, error: unknown) => {
  if (isCancel(error)) return;

  const err = error as {
    config?: { method?: string; baseURL?: string; url?: string };
    response?: { status?: number; data?: unknown };
    message?: string;
  };
  // Recipient endpoint may contain confidential bank details; never log its response body or error message.
  const path = err.config?.url ?? "";
  const sensitiveSettings = err.config?.method?.toLowerCase() !== "get" &&
    /^\/superadmin\/settings(?:\/history\/[^/]+\/restore)?$/.test(path);
  const sensitiveRecipient = /^\/admin\/refunds\/\d+\/recipient(?:-link)?$/.test(err.config?.url ?? "");
  console.error(
    `[${source}]`,
    String(err.config?.method ?? "?").toUpperCase(),
    `${err.config?.baseURL ?? ""}${err.config?.url ?? ""}`,
    err.response?.status ?? "NETWORK_ERROR",
    sensitiveRecipient || sensitiveSettings ? "REDACTED" : err.response?.data ?? err.message,
  );
};

const isHandledSuperadminUserLockError = (error: unknown) => {
  const err = error as {
    config?: { method?: string; url?: string };
    response?: { status?: number };
  };
  return (
    err.response?.status === 422 &&
    String(err.config?.method ?? "").toLowerCase() === "put" &&
    /^\/superadmin\/users\/\d+\/lock$/.test(err.config?.url ?? "")
  );
};

const isHandledQuoteValidationError = (error: unknown) => {
  const err = error as {
    config?: { method?: string; url?: string };
    response?: { status?: number };
  };
  return (
    err.response?.status === 422 &&
    String(err.config?.method ?? "").toLowerCase() === "post" &&
    (err.config?.url ?? "") === "/checkout/quote"
  );
};

export const getRootDomain = () =>
  process.env.NEXT_PUBLIC_ROOT_DOMAIN || "localhost";

export const getPlatformHost = () =>
  process.env.NEXT_PUBLIC_PLATFORM_DOMAIN || `platform.${getRootDomain()}`;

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
const configuredApiBaseUrl = process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000/api";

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
    config.baseURL = getApiBaseUrl();
    const tenantHost = getRequestedTenantHost();
    if (tenantHost) {
      config.headers["X-Tenant-Host"] = tenantHost;
    }

    const cartSessionId = getCartSessionId();
    if (cartSessionId && !config.headers["X-Cart-Session"]) {
      config.headers["X-Cart-Session"] = cartSessionId;
    }

    // 3. Attach auth token, except for checkout: the checkout mutation uses the
    // customer client when signed in, and guest checkout must not send a
    // merchant admin token.
    const isCheckoutRequest = ["/checkout", "/checkout/quote"].includes(config.url ?? "");
    const token = readAccessToken();
    if (token && !isCheckoutRequest) {
      config.headers.Authorization = `Bearer ${token}`;
    }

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

    if (
      error.response?.status === 401 &&
      !error.config?.url?.includes("/auth/logout") &&
      (isMerchantAdminPage || isSuperAdminPage)
    ) {
      const requestToken = readBearerToken(error.config);
      if (requestToken && readAccessToken() === requestToken) {
        expireAdminSession(requestToken);
      }
      return Promise.reject(error);
    }

    if (!isHandledQuoteValidationError(error) && !isHandledSuperadminUserLockError(error)) {
      logRequestError("api", error);
    }
    return Promise.reject(error);
  }
);

attachNetworkRetry(axios);
axios.interceptors.response.use(
  (response) => response,
  (error) => {
    const pathname = typeof window === "undefined" ? "" : window.location.pathname;
    const config = error?.config;
    const shouldSkipAuthMeLog =
      (pathname === "/auth/login" || pathname === "/auth/register") &&
      error?.response?.status === 401 &&
      config != null &&
      String(config.method ?? "").toLowerCase() === "get" &&
      Boolean(readBearerToken(config)) &&
      axios.getUri(config) === `${getApiBaseUrl()}/auth/me`;
    const shouldSkipLoginValidationLog =
      error?.response?.status === 422 &&
      error.config != null &&
      error.config.method?.toLowerCase() === "post" &&
      axios.getUri(error.config) === getApiBaseUrl() + "/auth/login";

    if (!shouldSkipAuthMeLog && !shouldSkipLoginValidationLog) {
      logRequestError("axios", error);
    }
    return Promise.reject(error);
  },
);

export default api;
