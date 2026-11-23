"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import customerApi, {
  clearCustomerToken,
  getCustomerToken,
  setCustomerToken,
} from "@/lib/customerApi";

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

interface RegisterPayload {
  name: string;
  email: string;
  phone?: string;
  password: string;
  password_confirmation: string;
}

interface CustomerAuthContextValue {
  account: CustomerAccount | null;
  customer: TenantCustomer | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (payload: RegisterPayload) => Promise<void>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
}

const CustomerAuthContext = createContext<CustomerAuthContextValue | null>(null);

export function CustomerAuthProvider({ children }: { children: React.ReactNode }) {
  const [account, setAccount] = useState<CustomerAccount | null>(null);
  const [customer, setCustomer] = useState<TenantCustomer | null>(null);
  const [loading, setLoading] = useState(
    () => typeof window !== "undefined" && Boolean(getCustomerToken()),
  );

  const applySession = useCallback((data: { account: CustomerAccount; customer: TenantCustomer }) => {
    setAccount(data.account);
    setCustomer(data.customer);
  }, []);

  const refresh = useCallback(async () => {
    if (!getCustomerToken()) {
      setAccount(null);
      setCustomer(null);
      setLoading(false);
      return;
    }

    try {
      const res = await customerApi.get("/customer/me");
      applySession(res.data);
    } catch {
      clearCustomerToken();
      setAccount(null);
      setCustomer(null);
    } finally {
      setLoading(false);
    }
  }, [applySession]);

  useEffect(() => {
    if (!getCustomerToken()) {
      return;
    }

    let cancelled = false;
    customerApi
      .get("/customer/me")
      .then((res) => {
        if (!cancelled) applySession(res.data);
      })
      .catch(() => {
        clearCustomerToken();
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [applySession]);

  const login = useCallback(
    async (email: string, password: string) => {
      const res = await customerApi.post("/customer/login", { email, password });
      setCustomerToken(res.data.token);
      applySession(res.data);
    },
    [applySession],
  );

  const register = useCallback(
    async (payload: RegisterPayload) => {
      const res = await customerApi.post("/customer/register", payload);
      setCustomerToken(res.data.token);
      applySession(res.data);
    },
    [applySession],
  );

  const logout = useCallback(async () => {
    try {
      await customerApi.post("/customer/logout");
    } catch {
      // Token may already be expired; clearing it locally is enough.
    } finally {
      clearCustomerToken();
      setAccount(null);
      setCustomer(null);
    }
  }, []);

  const value = useMemo(
    () => ({ account, customer, loading, login, register, logout, refresh }),
    [account, customer, loading, login, register, logout, refresh],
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
