"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { Loader2, LogIn } from "lucide-react";
import { useCustomerAuth } from "@/components/storefront/CustomerAuthProvider";
import { useCustomerLogin } from "@/components/storefront/CustomerLoginProvider";
import AccountContent from "@/features/storefront/account/AccountContent";
import StoreHomeLink from "@/features/storefront/account/StoreHomeLink";

export default function AccountPage() {
  return <Suspense fallback={<p role="status">Đang tải tài khoản…</p>}><AccountPageContent /></Suspense>;
}

function AccountPageContent() {
  const params = useSearchParams();
  const values = params.getAll("order");
  const orderNumber = values.length === 1 && /^[a-z0-9-]{1,80}$/i.test(values[0])
    ? values[0].toUpperCase() : null;
  const { account, customer, loading, logout, refresh } = useCustomerAuth();
  const { openLogin } = useCustomerLogin();

  if (loading) {
    return (
      <div className="container mx-auto py-16 px-4 max-w-6xl flex items-center justify-center min-h-[60vh]">
        <Loader2 className="w-6 h-6 animate-spin text-tenant-foreground" />
      </div>
    );
  }

  if (!customer) {
    return (
      <div className="container mx-auto py-16 px-4 max-w-md min-h-[60vh]">
        <StoreHomeLink />
        <div className="rounded-2xl border border-tenant-foreground/10 bg-tenant-surface p-8 text-center shadow-sm">
          <span className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-tenant-primary text-tenant-primary-foreground">
            <LogIn className="h-6 w-6" />
          </span>
          <h1 className="text-xl font-bold text-tenant-foreground">Đăng nhập để xem tài khoản</h1>
          <p className="mt-2 text-sm text-tenant-foreground/70">
            {orderNumber ? "Hãy đăng nhập bằng email đã dùng để đặt đơn. Bạn không cần gửi thông tin tài khoản ngân hàng qua email." : <>
            Theo dõi đơn hàng, lưu địa chỉ giao hàng và quản lý hồ sơ của bạn.
            </>}
          </p>
          <button
            type="button"
            onClick={openLogin}
            className="mt-6 w-full rounded-md bg-tenant-primary px-4 py-2 text-sm font-semibold text-tenant-primary-foreground hover:opacity-90"
          >
            Đăng nhập
          </button>
        </div>
      </div>
    );
  }

  return (
    <AccountContent
      key={JSON.stringify([customer.id, account?.id, orderNumber])}
      initialOrderNumber={orderNumber}
      account={account}
      customer={customer}
      onLogout={async () => {
        await logout();
      }}
      onRefresh={refresh}
    />
  );
}
