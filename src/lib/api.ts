import axios from "axios";

// Helper to determine the API base URL based on the current window location
export const getApiBaseUrl = () => {
  if (typeof window !== "undefined") {
    // If we're on a tenant subdomain (e.g., abc.localhost:3000),
    // the API should also use that subdomain (abc.localhost:8000)
    const hostname = window.location.hostname;
    const protocol = window.location.protocol;
    // Map localhost:3000 -> localhost:8000
    // Map abc.localhost:3000 -> abc.localhost:8000
    return `${protocol}//${hostname}:8000/api`;
  }
  return "http://localhost:8000/api";
};

const api = axios.create({
  baseURL: "http://localhost:8000/api", // Fallback, will be overridden by interceptor
  headers: {
    "Content-Type": "application/json",
    Accept: "application/json",
  },
});

api.interceptors.request.use((config) => {
  if (typeof window !== "undefined") {
    // 1. Set dynamic Base URL based on current host
    config.baseURL = getApiBaseUrl();

    // 2. Attach auth token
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
    if (error.response?.status === 401) {
      if (typeof window !== "undefined") {
        localStorage.removeItem("access_token");
        window.location.href = "/auth/login";
      }
    }
    return Promise.reject(error);
  }
);

export default api;
