"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ChevronDown,
  Loader2,
  LogOut,
  Store,
} from "lucide-react";
import api, { TENANT_ID_KEY } from "@/lib/api";
import { useAccessToken } from "@/lib/useAccessToken";
import { useAdminAccess } from "@/components/admin/AdminAccessProvider";
import { OrderNotificationBell } from "@/components/admin/OrderNotificationBell";
import SubscriptionStatusBadge from "@/components/admin/SubscriptionStatusBadge";
import { AppThemeToggle } from "@/components/ui/app-theme";
import AdminStoreMenu from "@/components/admin/AdminStoreMenu";
import AdminQuickSearch from "@/components/admin/AdminQuickSearch";

export default function AdminHeader() {
  const router = useRouter();
  const { tenantName, loading, stores, role } = useAdminAccess();
  const accessToken = useAccessToken();
  const [loggingOut, setLoggingOut] = useState(false);

  const handleLogout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);

    try {
      await api.post("/auth/logout");
    } catch {
    }

    localStorage.removeItem("access_token");
    localStorage.removeItem(TENANT_ID_KEY);
    router.replace("/auth/login");
  };

  const roleLabel =
    role === "owner" ? "Owner" : role === "admin" ? "Admin" : role ? "Staff" : "Merchant Admin";

  return (
    <header className="sticky top-0 z-30 flex h-[68px] shrink-0 items-center gap-3 border-b border-[var(--app-border)] bg-[var(--app-card)] px-4 text-[var(--app-card-foreground)] backdrop-blur-xl sm:px-6">
      <AdminQuickSearch />

      <div className="ml-auto flex shrink-0 items-center gap-2 sm:gap-3">
        {stores.length > 1 ? (
          <Link
            href="/admin/select-store"
            title="Chọn cửa hàng"
            className="hidden items-center gap-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-canvas)] px-3 py-2 text-xs font-semibold text-[var(--app-card-foreground)] transition-colors hover:border-[var(--app-focus)] hover:text-[var(--app-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] md:flex"
          >
            <Store className="h-4 w-4 text-[var(--app-primary)]" />
            {loading ? (
              <Loader2 className="h-3 w-3 animate-spin" />
            ) : (
              <>
                <span className="max-w-[140px] truncate">{tenantName || "Local Store"}</span>
                <ChevronDown className="h-3.5 w-3.5 text-[var(--app-muted-foreground)]" />
              </>
            )}
          </Link>
        ) : (
          <div className="hidden items-center gap-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-canvas)] px-3 py-2 text-xs font-semibold text-[var(--app-card-foreground)] md:flex">
            <Store className="h-4 w-4 text-[var(--app-primary)]" />
            <span className="max-w-[140px] truncate">
              {loading ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : (
                tenantName || "Local Store"
              )}
            </span>
          </div>
        )}

        {role === "owner" && accessToken ? <SubscriptionStatusBadge key={accessToken} /> : null}

        <OrderNotificationBell />
        <AppThemeToggle />

        <div className="mx-1 hidden h-8 w-px bg-[var(--app-border)] lg:block" />

        <AdminStoreMenu roleLabel={roleLabel} />

        <button
          onClick={handleLogout}
          disabled={loggingOut}
          className="flex h-9 w-9 items-center justify-center rounded-xl text-[var(--app-muted-foreground)] transition-colors hover:bg-[var(--app-danger-bg)] hover:text-[var(--app-danger)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] disabled:opacity-60"
          title="Đăng xuất"
          aria-label="Đăng xuất"
        >
          {loggingOut ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <LogOut className="h-4 w-4" />
          )}
        </button>
      </div>
    </header>
  );
}
