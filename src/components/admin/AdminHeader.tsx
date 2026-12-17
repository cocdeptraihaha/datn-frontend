"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ChevronDown,
  Loader2,
  LogOut,
  Search,
  Store,
  X,
} from "lucide-react";
import api, { TENANT_ID_KEY } from "@/lib/api";
import { useAccessToken } from "@/lib/useAccessToken";
import { useAdminAccess } from "@/components/admin/AdminAccessProvider";
import { OrderNotificationBell } from "@/components/admin/OrderNotificationBell";
import SubscriptionStatusBadge from "@/components/admin/SubscriptionStatusBadge";
import { adminNavItems } from "@/components/admin/adminNav";
import { AppThemeToggle } from "@/components/ui/app-theme";
import AdminStoreMenu from "@/components/admin/AdminStoreMenu";

export default function AdminHeader() {
  const router = useRouter();
  const { tenantName, loading, stores, role, can } = useAdminAccess();
  const accessToken = useAccessToken();
  const ownsAnyStore = stores.some((store) => store.role === "owner");
  const [loggingOut, setLoggingOut] = useState(false);
  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const isShortcut =
        (event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k";
      if (isShortcut) {
        event.preventDefault();
        searchRef.current?.focus();
      }
      if (event.key === "Escape") {
        setSearchOpen(false);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const results = query.trim()
    ? adminNavItems
        .filter(
          (item) =>
            (item.ownerOfAnyStore
              ? !loading && ownsAnyStore
              : (!item.ownerOnly || (!loading && role === "owner")) && (loading || can(item.permission))) &&
            (item.name.toLowerCase().includes(query.trim().toLowerCase()) ||
              item.description.toLowerCase().includes(query.trim().toLowerCase())),
        )
        .slice(0, 6)
    : [];

  const goTo = (href: string) => {
    setQuery("");
    setSearchOpen(false);
    router.push(href);
  };

  const handleSearchSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (results.length > 0) goTo(results[0].href);
  };

  const handleLogout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);

    // Thu hồi token phía server trước khi xóa phiên cục bộ.
    try {
      await api.post("/auth/logout");
    } catch {
      // Token có thể đã hết hạn — vẫn tiếp tục đăng xuất phía client.
    }

    localStorage.removeItem("access_token");
    localStorage.removeItem(TENANT_ID_KEY);
    router.replace("/auth/login");
  };

  const roleLabel =
    role === "owner" ? "Owner" : role === "admin" ? "Admin" : role ? "Staff" : "Merchant Admin";

  return (
    <header className="sticky top-0 z-30 flex h-[68px] shrink-0 items-center gap-3 border-b border-[var(--app-border)] bg-[var(--app-card)] px-4 text-[var(--app-card-foreground)] backdrop-blur-xl sm:px-6">
      <form onSubmit={handleSearchSubmit} className="relative w-full max-w-md">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--app-muted-foreground)]" />
        <input
          ref={searchRef}
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setSearchOpen(true);
          }}
          onFocus={() => setSearchOpen(true)}
          onBlur={() => window.setTimeout(() => setSearchOpen(false), 120)}
          placeholder="Tìm kiếm nhanh…"
          aria-label="Tìm kiếm nhanh trong khu quản trị"
          className="h-10 w-full rounded-xl border border-[var(--app-input)] bg-[var(--app-canvas)] pl-10 pr-20 text-sm text-[var(--app-card-foreground)] transition-colors placeholder:text-[var(--app-muted-foreground)] focus:border-[var(--app-focus)] focus:bg-[var(--app-card)] focus:outline-none focus:ring-2 focus:ring-[var(--app-focus)]"
        />
        {query ? (
          <button
            type="button"
            onClick={() => {
              setQuery("");
              searchRef.current?.focus();
            }}
            className="absolute right-14 top-1/2 -translate-y-1/2 rounded-md p-1 text-[var(--app-muted-foreground)] transition-colors hover:text-[var(--app-card-foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]"
            aria-label="Xóa tìm kiếm"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        ) : null}
        <kbd className="pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 rounded-md border border-[var(--app-border)] bg-[var(--app-muted)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--app-muted-foreground)] sm:block">
          ⌘K
        </kbd>

        {searchOpen && query.trim() ? (
          <div className="absolute left-0 right-0 top-12 overflow-hidden rounded-xl border border-[var(--app-border)] bg-[var(--app-popover)] text-[var(--app-popover-foreground)] shadow-pop">
            {results.length === 0 ? (
              <p className="px-4 py-6 text-center text-sm text-[var(--app-muted-foreground)]">
                Không tìm thấy mục phù hợp.
              </p>
            ) : (
              <ul className="divide-y divide-[var(--app-border)]">
                {results.map((item) => (
                  <li key={item.href}>
                    <button
                      type="button"
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => goTo(item.href)}
                      className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-[var(--app-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]"
                    >
                      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--app-accent)] text-[var(--app-accent-foreground)]">
                        <item.icon className="h-4 w-4" />
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium text-[var(--app-popover-foreground)]">
                          {item.name}
                        </span>
                        <span className="block truncate text-xs text-[var(--app-muted-foreground)]">
                          {item.description}
                        </span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : null}
      </form>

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
