import axios from "axios";
import { getApiBaseUrl } from "@/lib/api";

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

// Root-host SSO session (not tenant scoped). Separate key on the root origin.
const SSO_TOKEN_KEY = "customer_sso_token";

export const getSsoToken = (): string | null => {
  if (typeof window === "undefined") return null;
  return sessionStorage.getItem(SSO_TOKEN_KEY);
};

export const setSsoToken = (token: string) => {
  sessionStorage.setItem(SSO_TOKEN_KEY, token);
};

export const clearSsoToken = () => {
  sessionStorage.removeItem(SSO_TOKEN_KEY);
};

export const customerApi = axios.create({
  headers: {
    "Content-Type": "application/json",
    Accept: "application/json",
  },
});

customerApi.interceptors.request.use((config) => {
  if (typeof window !== "undefined") {
    config.baseURL = getApiBaseUrl();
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
