import axios from "axios";

// Lỗi HTTP chỉ hiện toast, vẫn cần log đầy đủ để debug.
const logRequestError = (source: string, error: unknown) => {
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

// Stores the tenant subdomain (e.g. "myshop.localhost") of the logged-in user
// so admin APIs can be called from the central app host (app.localhost).
export const TENANT_API_HOST_KEY = "tenant_api_host";

// Check if currently visiting a tenant subdomain (e.g. store1.localhost:3000)
export const isTenantHost = () => {
  if (typeof window === "undefined") return false;
  const hostname = window.location.hostname;
  const rootDomain = process.env.NEXT_PUBLIC_ROOT_DOMAIN || "localhost";

  if (hostname === "localhost" || hostname === "127.0.0.1") return false;
  if (
    hostname === rootDomain ||
    hostname === `www.${rootDomain}` ||
    hostname === `app.${rootDomain}`
  ) {
    return false;
  }

  return hostname.endsWith(`.${rootDomain}`);
};

// Helper to determine the API base URL based on the current window location
export const getApiBaseUrl = () => {
  if (typeof window !== "undefined") {
    const protocol = window.location.protocol;

    // On the central host there is no tenant context, but the admin APIs are
    // tenant-scoped. When the user already has a store, send admin requests to
    // the store subdomain (resolved from /auth/me) instead of the central host.
    if (
      !isTenantHost() &&
      window.location.pathname.startsWith("/admin")
    ) {
      const tenantHost = localStorage.getItem(TENANT_API_HOST_KEY);
      if (tenantHost) {
        return `${protocol}//${tenantHost}:8000/api`;
      }
    }

    // If we're on a tenant subdomain (e.g., abc.localhost:3000),
    // the API should also use that subdomain (abc.localhost:8000)
    const hostname = window.location.hostname;
    return `${protocol}//${hostname}:8000/api`;
  }
  return "http://localhost:8000/api";
};

/** Host trung tâm người dùng đã đăng nhập, để logout quay về đúng nơi. */
export const CENTRAL_ORIGIN_KEY = "central_origin";

/**
 * Đọc token được chuyển qua URL fragment khi redirect sang subdomain cửa hàng.
 *
 * localStorage được tách theo từng origin, nên token lưu ở `app.localhost`
 * không tồn tại ở `shop.localhost`. Khi redirect qua origin khác, token được
 * gắn vào fragment (`#access_token=...`) — fragment không gửi lên server — rồi
 * được lưu vào localStorage của origin mới và xóa khỏi URL.
 */
const parseUrlFragment = (hash: string): URLSearchParams | null =>
  hash.startsWith("#") ? new URLSearchParams(hash.slice(1)) : null;

export const extractAccessTokenFromHash = (hash: string): string | null =>
  parseUrlFragment(hash)?.get("access_token") ?? null;

// Chỉ chấp nhận origin thuộc host trung tâm để tránh redirect ra ngoài.
const isCentralOrigin = (origin: string): boolean => {
  try {
    const { hostname } = new URL(origin);
    const rootDomain = process.env.NEXT_PUBLIC_ROOT_DOMAIN || "localhost";

    return [rootDomain, `app.${rootDomain}`, `www.${rootDomain}`].includes(
      hostname,
    );
  } catch {
    return false;
  }
};

export const consumeAccessTokenFromUrl = (): string | null => {
  if (typeof window === "undefined") return null;

  const params = parseUrlFragment(window.location.hash);
  const token = params?.get("access_token");
  if (!token) return null;

  localStorage.setItem("access_token", token);

  // Ghi nhớ host trung tâm để trang đăng xuất quay về đúng nơi.
  const centralOrigin = params?.get("central_origin");
  if (centralOrigin && isCentralOrigin(centralOrigin)) {
    localStorage.setItem(CENTRAL_ORIGIN_KEY, centralOrigin);
  }

  // Xóa token khỏi URL/history sau khi đã lưu.
  window.history.replaceState(
    null,
    "",
    window.location.pathname + window.location.search,
  );

  return token;
};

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
  baseURL: "http://localhost:8000/api",
  headers: {
    "Content-Type": "application/json",
    Accept: "application/json",
  },
});

api.interceptors.request.use((config) => {
  if (typeof window !== "undefined") {
    // 1. Set dynamic Base URL based on current host
    config.baseURL = getApiBaseUrl();

    // 2. Attach cart session id
    const cartSessionId = getCartSessionId();
    if (cartSessionId) {
      config.headers["X-Cart-Session"] = cartSessionId;
    }

    // 3. Attach auth token. A token handed over via the URL (when arriving
    // from another subdomain) takes precedence over a stale stored one.
    const token =
      consumeAccessTokenFromUrl() || localStorage.getItem("access_token");
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    logRequestError("api", error);

    // Only redirect to login on 401 if it was an authenticated admin route.
    // Bỏ qua logout: token có thể đã hết hạn và ta tự điều hướng sau đó.
    if (
      error.response?.status === 401 &&
      !error.config?.url?.includes("/auth/logout")
    ) {
      if (typeof window !== "undefined" && window.location.pathname.startsWith("/admin")) {
        localStorage.removeItem("access_token");
        window.location.replace("/auth/login");
      }
    }
    return Promise.reject(error);
  }
);

// Interceptor của instance `api` không áp dụng cho các trang gọi `axios` trực tiếp (auth).
axios.interceptors.response.use(
  (response) => response,
  (error) => {
    logRequestError("axios", error);
    return Promise.reject(error);
  },
);

export default api;
