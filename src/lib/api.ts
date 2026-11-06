import axios from "axios";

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

    // 3. Attach auth token
    const token = localStorage.getItem("access_token");
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    // Only redirect to login on 401 if it was an authenticated admin route
    if (error.response?.status === 401) {
      if (typeof window !== "undefined" && window.location.pathname.startsWith("/admin")) {
        localStorage.removeItem("access_token");
        window.location.replace("/auth/login");
      }
    }
    return Promise.reject(error);
  }
);

export default api;
