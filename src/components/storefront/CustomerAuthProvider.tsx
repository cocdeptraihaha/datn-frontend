"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import customerApi, {
  clearCustomerToken,
  getCustomerToken,
  setCustomerToken,
} from "@/lib/customerApi";
import { unwrapData } from "@/lib/apiEnvelope";
import { resetCartCache } from "@/features/cart/queries";

export interface CustomerAccount {
  id: number;
  name: string;
  email: string;
  phone?: string | null;
}

export interface TenantCustomer {
  id: number;
  name: string;
  email?: string | null;
  phone?: string | null;
  gender?: string | null;
  default_address?: Record<string, string> | null;
  loyalty_points?: number;
}

interface CustomerAuthContextValue {
  account: CustomerAccount | null;
  customer: TenantCustomer | null;
  loading: boolean;
  requestOtp: (email: string) => Promise<void>;
  verifyOtp: (email: string, code: string) => Promise<void>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
}

const subscribeToCustomerToken = (onStoreChange: () => void) => {
  if (typeof window === "undefined") return () => {};
  window.addEventListener("storage", onStoreChange);
  return () => window.removeEventListener("storage", onStoreChange);
};

const getCustomerTokenSnapshot = () => getCustomerToken();
const getCustomerTokenServerSnapshot = () => undefined;

const CustomerAuthContext = createContext<CustomerAuthContextValue | null>(null);

// The token is part of the key so a new session never reuses the old cache.
const customerMeKey = (token: string | null) => ["customer", "me", token ?? "anonymous"] as const;

export function CustomerAuthProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();
  const [tokenOverride, setToken] = useState<string | null | undefined>(undefined);
  const storedToken = useSyncExternalStore<string | null | undefined>(
    subscribeToCustomerToken,
    getCustomerTokenSnapshot,
    getCustomerTokenServerSnapshot,
  );
  const token = tokenOverride !== undefined ? tokenOverride : (storedToken ?? null);
  const sessionReady = tokenOverride !== undefined || storedToken !== undefined;

  const meQuery = useQuery({
    queryKey: customerMeKey(token),
    queryFn: async () => (await customerApi.get("/customer/me")).data,
    enabled: Boolean(token),
    retry: false,
  });

  const sessionToken = meQuery.isError ? null : token;
  useEffect(() => {
    if (meQuery.isError) {
      queryClient.removeQueries({ queryKey: ["customer", "orders"] });
      resetCartCache(queryClient);
    }
  }, [meQuery.isError, queryClient]);
  const account: CustomerAccount | null = sessionToken
    ? (unwrapData<{ account?: CustomerAccount }>(meQuery.data)?.account ?? null)
    : null;
  const customer: TenantCustomer | null = sessionToken
    ? (unwrapData<{ customer?: TenantCustomer }>(meQuery.data)?.customer ?? null)
    : null;
  const loading = !sessionReady || (Boolean(sessionToken) && meQuery.isLoading);

  const refresh = useCallback(async () => {
    if (!getCustomerToken()) {
      setToken(null);
      return;
    }
    await queryClient.invalidateQueries({ queryKey: ["customer", "me"] });
  }, [queryClient]);

  const requestOtp = useCallback(async (email: string) => {
    await customerApi.post("/customer/otp/request", { email });
  }, []);

  const verifyOtp = useCallback(
    async (email: string, code: string) => {
      const res = await customerApi.post("/customer/otp/verify", { email, code });
      const session = res.data as {
        token: string;
        account: CustomerAccount;
        customer: TenantCustomer;
      };
      setCustomerToken(session.token);
      queryClient.removeQueries({ queryKey: ["customer"] });
      resetCartCache(queryClient);
      queryClient.setQueryData(customerMeKey(session.token), {
        data: { account: session.account, customer: session.customer },
      });
      setToken(session.token);
    },
    [queryClient],
  );

  const logout = useCallback(async () => {
    try {
      await customerApi.post("/customer/logout");
    } catch {
    } finally {
      clearCustomerToken();
      setToken(null);
      queryClient.removeQueries({ queryKey: ["customer"] });
      resetCartCache(queryClient);
    }
  }, [queryClient]);

  const value = useMemo(
    () => ({ account, customer, loading, requestOtp, verifyOtp, logout, refresh }),
    [account, customer, loading, requestOtp, verifyOtp, logout, refresh],
  );

  return (
    <CustomerAuthContext.Provider value={value}>
      {children}
    </CustomerAuthContext.Provider>
  );
}

export function useCustomerAuth(): CustomerAuthContextValue {
  const context = useContext(CustomerAuthContext);
  if (!context) {
    throw new Error("useCustomerAuth must be used within CustomerAuthProvider");
  }
  return context;
}
