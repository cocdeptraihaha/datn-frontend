import axios, { type InternalAxiosRequestConfig } from "axios";
import { getApiBaseUrl, getRequestedTenantHost } from "@/lib/api";
import { attachNetworkRetry } from "@/lib/axiosRetry";

export const CUSTOMER_SESSION_INVALIDATED_EVENT = "customer-session-invalidated";

type CustomerRequestConfig = InternalAxiosRequestConfig & {
  __customerToken?: string | null;
};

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

const notifyCustomerSessionInvalidated = () => {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(CUSTOMER_SESSION_INVALIDATED_EVENT));
  }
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
    (config as CustomerRequestConfig).__customerToken = token;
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
      const requestToken =
        (error.config as CustomerRequestConfig | undefined)?.__customerToken ?? null;
      if (requestToken && getCustomerToken() === requestToken) {
        clearCustomerToken();
        notifyCustomerSessionInvalidated();
      }
    }
    return Promise.reject(error);
  },
);

export default customerApi;
