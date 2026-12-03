"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Building2,
  ClipboardList,
  CreditCard,
  ExternalLink,
  LayoutDashboard,
  Receipt,
  ShieldCheck,
  Users,
} from "lucide-react";
import { cn } from "@/lib/utils";

const navigationGroups = [
  {
    id: "overview",
    label: "Tổng quan",
    items: [
      { name: "Tổng quan Platform", short: "Tổng quan", href: "/superadmin", icon: LayoutDashboard },
    ],
  },
  {
    id: "operations",
    label: "Vận hành",
    items: [
      { name: "Quản lý Cửa hàng", short: "Cửa hàng", href: "/superadmin/tenants", icon: Building2 },
    ],
  },
  {
    id: "billing",
    label: "Gói cước & thanh toán",
    items: [
      { name: "Gói cước SaaS", short: "Gói cước", href: "/superadmin/plans", icon: CreditCard },
      { name: "Đăng ký gói", short: "Đăng ký", href: "/superadmin/subscriptions", icon: ClipboardList },
      { name: "Hóa đơn nền tảng", short: "Hóa đơn", href: "/superadmin/invoices", icon: Receipt },
    ],
  },
  {
    id: "system",
    label: "Hệ thống",
    items: [
      { name: "Người dùng hệ thống", short: "Người dùng", href: "/superadmin/users", icon: Users },
    ],
  },
];

export default function SuperAdminSidebar() {
  const pathname = usePathname();

  return (
    <aside className="flex w-full shrink-0 flex-col border-b border-[var(--sa-border)] bg-[var(--sa-panel)] min-[1025px]:w-[226px] min-[1025px]:border-b-0 min-[1025px]:border-r">
      <div className="hidden h-16 shrink-0 items-center gap-2.5 border-b border-[var(--sa-border)] px-4 min-[1025px]:flex">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--sa-border)] bg-[var(--sa-panel-raised)] text-[var(--sa-accent)]">
          <ShieldCheck className="h-5 w-5" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <p className="truncate text-sm font-bold leading-tight text-[var(--sa-text)]">Super Admin</p>
          <p className="truncate text-[11px] leading-tight text-[var(--sa-muted)]">Platform HQ</p>
        </div>
      </div>

      <nav
        aria-label="Điều hướng quản trị"
        className="grid grid-cols-4 gap-1 px-1 py-1.5 sm:grid-cols-7 min-[1025px]:flex min-[1025px]:min-h-0 min-[1025px]:flex-1 min-[1025px]:flex-col min-[1025px]:gap-5 min-[1025px]:overflow-y-auto min-[1025px]:px-3 min-[1025px]:py-4"
      >
        {navigationGroups.map((group) => (
          <section key={group.id} aria-labelledby={`sa-nav-${group.id}`} className="contents min-[1025px]:block min-[1025px]:shrink-0 min-[1025px]:space-y-1">
            <h2 id={`sa-nav-${group.id}`} className="sr-only min-[1025px]:not-sr-only min-[1025px]:cursor-default min-[1025px]:select-none min-[1025px]:px-3 min-[1025px]:pb-0.5 min-[1025px]:text-[10px] min-[1025px]:leading-[14px] min-[1025px]:font-medium min-[1025px]:uppercase min-[1025px]:tracking-[0.08em] min-[1025px]:text-[color:color-mix(in_srgb,var(--sa-muted)_85%,var(--sa-panel))]">
              {group.label}
            </h2>
            {group.items.map((item) => {
              const isActive = pathname === item.href || (item.href !== "/superadmin" && pathname.startsWith(`${item.href}/`));

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={isActive ? "page" : undefined}
                  className={cn(
                    "flex min-h-[44px] min-w-0 shrink-0 flex-col items-center justify-center gap-1 rounded-xl px-1 text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sa-accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--sa-panel)] min-[1025px]:flex-row min-[1025px]:justify-start min-[1025px]:gap-3 min-[1025px]:px-3 lg:text-sm",
                    isActive
                      ? "bg-[var(--sa-accent)] text-[var(--sa-on-accent)] shadow-sm"
                      : "text-[var(--sa-muted)] hover:bg-[var(--sa-panel-raised)] hover:text-[var(--sa-text)]"
                  )}
                >
                  <item.icon className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
                  <span className="block w-full truncate text-center text-[10px] leading-tight min-[1025px]:hidden">{item.short}</span>
                  <span className="hidden min-[1025px]:inline">{item.name}</span>
                </Link>
              );
            })}
          </section>
        ))}

        <Link
          href="/admin"
          aria-label="Vào Merchant Admin"
          title="Vào Merchant Admin"
          className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center gap-2 rounded-xl px-3 text-[11px] font-medium text-[var(--sa-muted)] transition-colors hover:bg-[var(--sa-panel-raised)] hover:text-[var(--sa-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sa-accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--sa-panel)] min-[1025px]:mt-auto min-[1025px]:w-full min-[1025px]:justify-start min-[1025px]:border min-[1025px]:border-[var(--sa-border)] min-[1025px]:text-sm"
        >
          <ExternalLink className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
          <span className="hidden whitespace-nowrap min-[1025px]:inline">Vào Merchant Admin</span>
        </Link>
      </nav>
    </aside>
  );
}
