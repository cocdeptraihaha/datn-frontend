"use client";

import { createContext, useContext, useMemo, useState } from "react";
import { CustomerLoginDialog } from "./CustomerLoginDialog";

interface CustomerLoginContextValue {
  openLogin: () => void;
}

const CustomerLoginContext = createContext<CustomerLoginContextValue | null>(null);

export function CustomerLoginProvider({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);

  const value = useMemo(() => ({ openLogin: () => setOpen(true) }), []);

  return (
    <CustomerLoginContext.Provider value={value}>
      {children}
      <CustomerLoginDialog key={open ? "open" : "closed"} open={open} onOpenChange={setOpen} />
    </CustomerLoginContext.Provider>
  );
}

export function useCustomerLogin(): CustomerLoginContextValue {
  const context = useContext(CustomerLoginContext);

  if (!context) {
    throw new Error("useCustomerLogin must be used within CustomerLoginProvider");
  }

  return context;
}

const fallbackLogin: CustomerLoginContextValue = { openLogin: () => {} };

/** Same hook for previews that render outside the storefront provider. */
export function useOptionalCustomerLogin(): CustomerLoginContextValue {
  return useContext(CustomerLoginContext) ?? fallbackLogin;
}
