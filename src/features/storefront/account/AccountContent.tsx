"use client";

import { useState } from "react";
import {
  CustomerAccount,
  TenantCustomer,
} from "@/components/storefront/CustomerAuthProvider";
import { PaymentNoticesPanel } from "@/components/storefront/PaymentNoticesPanel";
import { getRequestedTenantHost } from "@/lib/api";
import AccountAddressPanel from "./AccountAddressPanel";
import AccountOrdersPanel from "./AccountOrdersPanel";
import AccountProfilePanel from "./AccountProfilePanel";
import AccountSidebar, { type AccountTab } from "./AccountSidebar";
import StoreHomeLink from "./StoreHomeLink";

interface AccountContentProps {
  initialOrderNumber: string | null;
  account: CustomerAccount | null;
  customer: TenantCustomer;
  onLogout: () => Promise<void>;
  onRefresh: () => Promise<void>;
}

export default function AccountContent({
  initialOrderNumber,
  account,
  customer,
  onLogout,
  onRefresh,
}: AccountContentProps) {
  const tenantKey = getRequestedTenantHost() ?? "";
  const [activeTab, setActiveTab] = useState<AccountTab>("orders");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const handleTabChange = (tab: AccountTab) => {
    setActiveTab(tab);
    setError("");
    setMessage("");
  };

  return (
    <div className="container mx-auto max-w-6xl min-h-[70vh] px-4 py-4 md:px-6 md:py-10">
      <StoreHomeLink />
      <h1 className="mb-4 text-2xl font-bold text-tenant-foreground md:mb-8 md:text-3xl">Tài khoản của tôi</h1>

      <div className="flex flex-col gap-4 md:flex-row md:gap-8">
        <AccountSidebar
          customerName={customer.name}
          email={account?.email}
          activeTab={activeTab}
          onTabChange={handleTabChange}
          onLogout={onLogout}
        />

        <main className="min-w-0 flex-1 space-y-4">
          {message && <p className="rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-700">{message}</p>}
          {error && <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

          <AccountOrdersPanel active={activeTab === "orders"} initialOrderNumber={initialOrderNumber} />

          <AccountAddressPanel
            active={activeTab === "address"}
            customer={customer}
            onRefresh={onRefresh}
            setMessage={setMessage}
            setError={setError}
          />

          {activeTab === "notices" && (
            <PaymentNoticesPanel
              tenantKey={tenantKey}
              customerId={customer.id}
              accountId={account?.id ?? null}
            />
          )}

          <AccountProfilePanel
            active={activeTab === "profile"}
            customer={customer}
            email={account?.email}
            onRefresh={onRefresh}
            setMessage={setMessage}
            setError={setError}
          />
        </main>
      </div>
    </div>
  );
}
