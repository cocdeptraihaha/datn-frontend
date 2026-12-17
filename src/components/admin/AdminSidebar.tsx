"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ExternalLink, Store } from "lucide-react";
import { cn } from "@/lib/utils";
import { useAdminAccess } from "@/components/admin/AdminAccessProvider";
import { useAdminPrefetch } from "@/lib/queries";
import {
  adminNavGroups,
  isAdminNavActive,
} from "@/components/admin/adminNav";

export default function AdminSidebar() {
  const pathname = usePathname();
  const { can, loading, domain, tenantName, role, stores } = useAdminAccess();
  const prefetch = useAdminPrefetch();
  const ownsAnyStore = stores.some((store) => store.role === "owner");

  const storefrontUrl =
    domain && typeof window !== "undefined"
      ? `${window.location.protocol}//${domain}${window.location.port ? `:${window.location.port}` : ""}/`
      : null;

  const groups = adminNavGroups
    .map((group) => ({
      ...group,
      items: group.items.filter((item) =>
        item.public
          ? true
          : item.ownerOfAnyStore
            ? !loading && ownsAnyStore
            : (!item.ownerOnly || (!loading && role === "owner")) && (loading || can(item.permission)),
      ),
    }))
    .filter((group) => group.items.length > 0);

  return (
    <aside className="app-chrome-dark flex w-[76px] shrink-0 flex-col border-r border-white/[0.06] bg-admin-sidebar lg:w-[264px]">
      <div className="flex h-[68px] shrink-0 items-center gap-3 border-b border-white/[0.06] px-4 lg:px-5">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 to-emerald-600 text-white shadow-[0_6px_18px_-6px_rgba(16,185,129,0.8)]">
          <Store className="h-[18px] w-[18px]" />
        </div>
        <div className="hidden min-w-0 lg:block">
          <p className="truncate text-[15px] font-semibold tracking-tight text-white">
            Tenantify
          </p>
          <p className="text-[10px] font-medium uppercase tracking-[0.2em] text-slate-400">
            Merchant portal
          </p>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {groups.map((group) => (
          <div key={group.label} className="mb-5 last:mb-0">
            <p className="mb-2 hidden px-3 text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-400 lg:block">
              {group.label}
            </p>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const isActive = isAdminNavActive(item, pathname);

                return (
                  <Link
                    key={`${group.label}-${item.href}`}
                    href={item.href}
                    title={item.name}
                    onMouseEnter={() => !loading && prefetch(item.href)}
                    onFocus={() => !loading && prefetch(item.href)}
                    className={cn(
                      "group relative flex items-center justify-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-medium transition-colors lg:justify-start",
                      isActive
                        ? "bg-white/[0.08] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]"
                        : "text-slate-400 hover:bg-white/[0.05] hover:text-slate-100",
                    )}
                  >
                    {isActive ? (
                      <span className="absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r-full bg-emerald-400" />
                    ) : null}
                    <item.icon
                      className={cn(
                        "h-[18px] w-[18px] shrink-0 transition-colors",
                        isActive
                          ? "text-emerald-400"
                          : "text-slate-500 group-hover:text-slate-300",
                      )}
                    />
                    <span className="hidden truncate lg:block">{item.name}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="shrink-0 space-y-2 border-t border-white/[0.06] p-3">
        {storefrontUrl ? (
          <a
            href={storefrontUrl}
            target="_blank"
            rel="noopener noreferrer"
            title="Xem storefront"
            className="flex items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-slate-400 transition-colors hover:bg-white/[0.05] hover:text-white lg:justify-between"
          >
            <span className="hidden lg:inline">Xem Storefront</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        ) : null}

        <div className="flex items-center justify-center gap-3 rounded-xl bg-white/[0.04] px-2 py-2.5 lg:px-3">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 text-xs font-semibold text-emerald-300">
            {(tenantName || "M").charAt(0).toUpperCase()}
          </div>
          <div className="hidden min-w-0 lg:block">
            <p className="truncate text-xs font-semibold text-slate-100">
              {tenantName || "Cửa hàng"}
            </p>
            <p className="truncate text-[11px] text-slate-400">Merchant Admin</p>
          </div>
        </div>
      </div>
    </aside>
  );
}
