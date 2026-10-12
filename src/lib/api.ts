import axios from "axios";

// Helper to determine the API base URL based on the current window location
export const getApiBaseUrl = () => {
  if (typeof window !== "undefined") {
    // If we're on a tenant subdomain (e.g., abc.localhost:3000),
    // the API should also use that subdomain (abc.localhost:8000)
    const hostname = window.location.hostname;
    const protocol = window.location.protocol;
    return `${protocol}//${hostname}:8000/api`;
  }
  return "http://localhost:8000/api";
};

// Check if currently visiting a tenant subdomain (e.g. store1.localhost:3000)
export const isTenantHost = () => {
  if (typeof window === "undefined") return false;
  const hostname = window.location.hostname;
  const parts = hostname.split(".");
  // If subdomain exists (e.g. store1.localhost or store1.domain.com) and is not www/localhost directly
  if (parts.length > 1 && parts[0] !== "localhost" && parts[0] !== "www") {
    return true;
  }
  return false;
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
