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
  CUSTOMER_SESSION_INVALIDATED_EVENT,
  clearCustomerToken,
  getCustomerToken,
  setCustomerToken,
} from "@/lib/customerApi";
import { unwrapData, unwrapMeta } from "@/lib/apiEnvelope";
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

const parseExpiresAt = (value: unknown): number | null => {
  if (typeof value !== "string" || value.trim() === "") return null;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : null;
};

const subscribeToCustomerToken = (onStoreChange: () => void) => {
  if (typeof window === "undefined") return () => {};
  window.addEventListener("storage", onStoreChange);
  window.addEventListener(CUSTOMER_SESSION_INVALIDATED_EVENT, onStoreChange);
  return () => {
    window.removeEventListener("storage", onStoreChange);
    window.removeEventListener(CUSTOMER_SESSION_INVALIDATED_EVENT, onStoreChange);
  };
};

const getCustomerTokenSnapshot = () => getCustomerToken();
const getCustomerTokenServerSnapshot = () => undefined;

const CustomerAuthContext = createContext<CustomerAuthContextValue | null>(null);

// The token is part of the key so a new session never reuses the old cache.
const customerMeKey = (token: string | null) => ["customer", "me", token ?? "anonymous"] as const;

const MAX_TIMER_DELAY = 2_147_483_647;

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

  const clearPrivateCaches = useCallback(() => {
    void queryClient.cancelQueries({ queryKey: ["customer"] });
    queryClient.removeQueries({ queryKey: ["customer"] });
    resetCartCache(queryClient);
  }, [queryClient]);

  const meQuery = useQuery({
    queryKey: customerMeKey(token),
    queryFn: async () => (await customerApi.get("/customer/me")).data,
    enabled: Boolean(token),
    retry: false,
  });

  const expiresAt = token
    ? parseExpiresAt(unwrapMeta(meQuery.data).expires_at)
    : null;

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

  const expireSession = useCallback(
    (expectedToken: string) => {
      if (getCustomerToken() !== expectedToken) return;
      clearCustomerToken();
      setToken(null);
      clearPrivateCaches();
    },
    [clearPrivateCaches],
  );

  useEffect(() => {
    if (!token || expiresAt === null) return;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const checkExpiry = () => {
      if (Date.now() >= expiresAt) {
        expireSession(token);
      }
    };
    const schedule = () => {
      const remaining = expiresAt - Date.now();
      if (remaining <= 0) {
        checkExpiry();
        return;
      }
      timer = setTimeout(schedule, Math.min(remaining, MAX_TIMER_DELAY));
    };
    const handleVisibility = () => {
      if (typeof document !== "undefined" && document.visibilityState === "visible") {
        checkExpiry();
      }
    };
    schedule();
    if (typeof document !== "undefined") {
      document.addEventListener("visibilitychange", handleVisibility);
    }
    return () => {
      if (timer !== null) clearTimeout(timer);
      if (typeof document !== "undefined") {
        document.removeEventListener("visibilitychange", handleVisibility);
      }
    };
  }, [token, expiresAt, expireSession]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const handleInvalidated = () => {
      if (getCustomerToken() !== null) return;
      setToken(undefined);
      clearPrivateCaches();
    };
    window.addEventListener(CUSTOMER_SESSION_INVALIDATED_EVENT, handleInvalidated);
    return () =>
      window.removeEventListener(CUSTOMER_SESSION_INVALIDATED_EVENT, handleInvalidated);
  }, [clearPrivateCaches]);

  const refresh = useCallback(async () => {
    if (!getCustomerToken()) {
      setToken(null);
      clearPrivateCaches();
      return;
    }
    await queryClient.invalidateQueries({ queryKey: ["customer", "me"] });
  }, [clearPrivateCaches, queryClient]);

  const requestOtp = useCallback(async (email: string) => {
    await customerApi.post("/customer/otp/request", { email });
  }, []);

  const verifyOtp = useCallback(
    async (email: string, code: string) => {
      const res = await customerApi.post("/customer/otp/verify", { email, code });
      const session = res.data as {
        token: string;
        expires_at?: unknown;
        account: CustomerAccount;
        customer: TenantCustomer;
      };
      const expiresAtFromServer = parseExpiresAt(session.expires_at);
      setCustomerToken(session.token);
      clearPrivateCaches();
      queryClient.setQueryData(customerMeKey(session.token), {
        data: { account: session.account, customer: session.customer },
        ...(expiresAtFromServer !== null && typeof session.expires_at === "string"
          ? { meta: { expires_at: session.expires_at } }
          : {}),
      });
      setToken(session.token);
    },
    [clearPrivateCaches, queryClient],
  );

  const logout = useCallback(async () => {
    try {
      await customerApi.post("/customer/logout");
    } catch {
    } finally {
      clearCustomerToken();
      setToken(null);
      clearPrivateCaches();
    }
  }, [clearPrivateCaches]);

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
