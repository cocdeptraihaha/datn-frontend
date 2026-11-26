import axios from "axios";
import { getApiBaseUrl, getRequestedTenantHost } from "@/lib/api";
import { attachNetworkRetry } from "@/lib/axiosRetry";

// Customer sessions are per storefront host; sessionStorage avoids persisted
// localStorage tokens and keeps each shop's session independent.
const tokenKey = () => `customer_token:${window.location.hostname}`;

export const getCustomerToken = (): string | null => {
  if (typeof window === "undefined") return null;
  return sessionStorage.getItem(tokenKey());
};

export const setCustomerToken = (token: string) => {
  sessionStorage.setItem(tokenKey(), token);
};

export const clearCustomerToken = () => {
  sessionStorage.removeItem(tokenKey());
};

export const customerApi = axios.create({
  headers: {
    "Content-Type": "application/json",
    Accept: "application/json",
  },
});

attachNetworkRetry(customerApi);

customerApi.interceptors.request.use((config) => {
  if (typeof window !== "undefined") {
    config.baseURL = getApiBaseUrl();
    const tenantHost = getRequestedTenantHost();
    if (tenantHost) {
      config.headers["X-Tenant-Host"] = tenantHost;
    }
    const token = getCustomerToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  }
  return config;
});

customerApi.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      clearCustomerToken();
    }
    return Promise.reject(error);
  },
);

export default customerApi;
