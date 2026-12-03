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
import { useAdminAccess } from "@/components/admin/AdminAccessProvider";
import { OrderNotificationBell } from "@/components/admin/OrderNotificationBell";
import SubscriptionStatusBadge from "@/components/admin/SubscriptionStatusBadge";
import { adminNavItems } from "@/components/admin/adminNav";
import { AppThemeToggle } from "@/components/ui/app-theme";

export default function AdminHeader() {
  const router = useRouter();
  const { tenantName, loading, stores, role, can } = useAdminAccess();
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
            (loading || ((!item.ownerOnly || role === "owner") && can(item.permission))) &&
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
    <header className="sticky top-0 z-30 flex h-[68px] shrink-0 items-center gap-3 border-b border-slate-200/80 bg-white/85 px-4 backdrop-blur-xl sm:px-6">
      <form onSubmit={handleSearchSubmit} className="relative w-full max-w-md">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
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
          className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50/80 pl-10 pr-20 text-sm text-slate-900 transition-colors placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/15"
        />
        {query ? (
          <button
            type="button"
            onClick={() => {
              setQuery("");
              searchRef.current?.focus();
            }}
            className="absolute right-14 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:text-slate-600"
            aria-label="Xóa tìm kiếm"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        ) : null}
        <kbd className="pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 rounded-md border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-medium text-slate-400 sm:block">
          ⌘K
        </kbd>

        {searchOpen && query.trim() ? (
          <div className="absolute left-0 right-0 top-12 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-pop">
            {results.length === 0 ? (
              <p className="px-4 py-6 text-center text-sm text-slate-500">
                Không tìm thấy mục phù hợp.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {results.map((item) => (
                  <li key={item.href}>
                    <button
                      type="button"
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => goTo(item.href)}
                      className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-slate-50"
                    >
                      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                        <item.icon className="h-4 w-4" />
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium text-slate-900">
                          {item.name}
                        </span>
                        <span className="block truncate text-xs text-slate-500">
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
            className="hidden items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:border-emerald-200 hover:text-emerald-700 md:flex"
          >
            <Store className="h-4 w-4 text-emerald-600" />
            {loading ? (
              <Loader2 className="h-3 w-3 animate-spin" />
            ) : (
              <>
                <span className="max-w-[140px] truncate">{tenantName || "Local Store"}</span>
                <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
              </>
            )}
          </Link>
        ) : (
          <div className="hidden items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 md:flex">
            <Store className="h-4 w-4 text-emerald-600" />
            <span className="max-w-[140px] truncate">
              {loading ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : (
                tenantName || "Local Store"
              )}
            </span>
          </div>
        )}

        <SubscriptionStatusBadge />

        <OrderNotificationBell />
        <AppThemeToggle />

        <div className="mx-1 hidden h-8 w-px bg-slate-200 lg:block" />

        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-900 text-xs font-semibold text-white app-inverse">
            {(tenantName || "M").charAt(0).toUpperCase()}
          </div>
          <div className="hidden leading-tight lg:block">
            <p className="max-w-[140px] truncate text-sm font-semibold text-slate-900">
              {tenantName || "Merchant Admin"}
            </p>
            <p className="text-[11px] text-slate-500">{roleLabel}</p>
          </div>
        </div>

        <button
          onClick={handleLogout}
          disabled={loggingOut}
          className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-rose-50 hover:text-rose-600 disabled:opacity-60"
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
