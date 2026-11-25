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

interface CustomerAuthContextValue {
  account: CustomerAccount | null;
  customer: TenantCustomer | null;
  loading: boolean;
  requestOtp: (email: string) => Promise<void>;
  verifyOtp: (email: string, code: string) => Promise<void>;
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

  const requestOtp = useCallback(async (email: string) => {
    await customerApi.post("/customer/otp/request", { email });
  }, []);

  const verifyOtp = useCallback(
    async (email: string, code: string) => {
      const res = await customerApi.post("/customer/otp/verify", { email, code });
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
