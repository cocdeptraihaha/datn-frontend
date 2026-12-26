"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  ArrowLeftRight,
  BarChart3,
  Building2,
  ClipboardList,
  CreditCard,
  ExternalLink,
  FileClock,
  Gauge,
  LayoutDashboard,
  Lock,
  Megaphone,
  Menu,
  QrCode,
  Receipt,
  Settings,
  ShieldCheck,
  Tag,
  Ticket,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { PERMISSIONS } from "@/lib/superadmin/contract";
import { useSuperAdminAccess } from "@/components/superadmin/SuperAdminAccess";
import { SA_FOCUS } from "@/components/superadmin/ui";

type NavItem = {
  name: string;
  short: string;
  href: string;
  icon: LucideIcon;
  permission: string;
  fallback?: { permission: string; href: string };
};

type NavGroup = {
  id: string;
  label: string;
  items: NavItem[];
};

export const SUPERADMIN_NAVIGATION: NavGroup[] = [
  {
    id: "overview",
    label: "Tổng quan",
    items: [
      {
        name: "Tổng quan nền tảng",
        short: "Tổng quan",
        href: "/superadmin",
        icon: LayoutDashboard,
        permission: PERMISSIONS.dashboardView,
      },
      {
        name: "Phân tích",
        short: "Phân tích",
        href: "/superadmin/analytics",
        icon: BarChart3,
        permission: PERMISSIONS.analyticsView,
      },
    ],
  },
  {
    id: "platform",
    label: "Quản lý nền tảng",
    items: [
      {
        name: "Cửa hàng (Tenants)",
        short: "Cửa hàng",
        href: "/superadmin/tenants",
        icon: Building2,
        permission: PERMISSIONS.tenantsView,
      },
      {
        name: "Tài khoản",
        short: "Tài khoản",
        href: "/superadmin/users",
        icon: Users,
        permission: PERMISSIONS.usersView,
        fallback: { permission: PERMISSIONS.rolesView, href: "/superadmin/users/roles" },
      },
      {
        name: "Tài nguyên cửa hàng",
        short: "Tài nguyên",
        href: "/superadmin/resource-usage",
        icon: Gauge,
        permission: PERMISSIONS.resourceUsageView,
        fallback: { permission: PERMISSIONS.domainsView, href: "/superadmin/resource-usage" },
      },
    ],
  },
  {
    id: "billing",
    label: "Gói cước & thanh toán",
    items: [
      {
        name: "Gói cước SaaS",
        short: "Gói cước",
        href: "/superadmin/plans",
        icon: CreditCard,
        permission: PERMISSIONS.plansView,
      },
      {
        name: "Đăng ký gói",
        short: "Đăng ký",
        href: "/superadmin/subscriptions",
        icon: ClipboardList,
        permission: PERMISSIONS.subscriptionsView,
      },
      {
        name: "Hóa đơn nền tảng",
        short: "Hóa đơn",
        href: "/superadmin/invoices",
        icon: Receipt,
        permission: PERMISSIONS.invoicesView,
      },
      {
        name: "Giao dịch SaaS",
        short: "Giao dịch",
        href: "/superadmin/transactions",
        icon: ArrowLeftRight,
        permission: PERMISSIONS.transactionsView,
      },
      {
        name: "Mã giảm giá",
        short: "Mã giảm",
        href: "/superadmin/coupons",
        icon: Tag,
        permission: PERMISSIONS.couponsView,
      },
      {
        name: "Giám sát thanh toán",
        short: "Thanh toán",
        href: "/superadmin/payments",
        icon: QrCode,
        permission: PERMISSIONS.paymentsView,
      },
    ],
  },
  {
    id: "support",
    label: "Hỗ trợ khách hàng",
    items: [
      {
        name: "Yêu cầu hỗ trợ",
        short: "Ticket",
        href: "/superadmin/support-tickets",
        icon: Ticket,
        permission: PERMISSIONS.ticketsView,
      },
      {
        name: "Thông báo",
        short: "Thông báo",
        href: "/superadmin/announcements",
        icon: Megaphone,
        permission: PERMISSIONS.announcementsView,
      },
    ],
  },
  {
    id: "system",
    label: "Quản trị hệ thống",
    items: [
      {
        name: "Sức khỏe hệ thống",
        short: "Sức khỏe",
        href: "/superadmin/system-health",
        icon: Activity,
        permission: PERMISSIONS.systemHealthView,
      },
      {
        name: "Bảo mật",
        short: "Bảo mật",
        href: "/superadmin/security",
        icon: Lock,
        permission: PERMISSIONS.securityView,
      },
      {
        name: "Cài đặt nền tảng",
        short: "Cài đặt",
        href: "/superadmin/settings",
        icon: Settings,
        permission: PERMISSIONS.settingsView,
      },
    ],
  },
];

export const NAV_TIMESTAMP_ICON = FileClock;

function SuperAdminBrand({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <Link href="/superadmin" onClick={onNavigate} className={cn("flex min-w-0 items-center gap-2.5 rounded-lg", SA_FOCUS)}>
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--sa-border)] bg-[var(--sa-panel-raised)] text-[var(--sa-accent)]">
        <ShieldCheck className="h-5 w-5" aria-hidden="true" />
      </span>
      <span className="min-w-0">
        <span className="block truncate text-sm font-bold leading-tight text-[var(--sa-text)]">Tenantify</span>
        <span className="block truncate text-[11px] leading-tight text-[var(--sa-muted)]">Super Admin Portal</span>
      </span>
    </Link>
  );
}

function SuperAdminNavigation({ scope, onNavigate }: {
  scope: "desktop" | "mobile";
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const { can, roleLabel, apiAvailable } = useSuperAdminAccess();

  const visibleGroups = SUPERADMIN_NAVIGATION.map((group) => ({
    ...group,
    items: group.items.flatMap((item) => {
      if (can(item.permission)) return [item];
      return item.fallback && can(item.fallback.permission) ? [{ ...item, ...item.fallback }] : [];
    }),
  })).filter((group) => group.items.length > 0);

  return (
      <nav
        aria-label="Điều hướng quản trị"
        className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto overscroll-contain px-3 py-4"
      >
        {visibleGroups.map((group) => (
          <section key={group.id} aria-labelledby={`sa-nav-${scope}-${group.id}`} className="space-y-1">
            <h2
              id={`sa-nav-${scope}-${group.id}`}
              className="select-none px-3 pb-1 text-[10px] font-semibold uppercase leading-[14px] tracking-[0.08em] text-[color:color-mix(in_srgb,var(--sa-muted)_82%,var(--sa-panel))]"
            >
              {group.label}
            </h2>
            {group.items.map((item) => {
              const isActive =
                pathname === item.href ||
                (item.href !== "/superadmin" && pathname.startsWith(`${item.href}/`));
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={isActive ? "page" : undefined}
                  onClick={onNavigate}
                  className={cn(
                    "flex min-h-[42px] min-w-0 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors",
                    SA_FOCUS,
                    isActive
                      ? "bg-[var(--sa-accent)] text-[var(--sa-on-accent)] shadow-sm"
                      : "text-[var(--sa-muted)] hover:bg-[var(--sa-panel-raised)] hover:text-[var(--sa-text)]",
                  )}
                >
                  <item.icon className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
                  <span className="truncate">{item.name}</span>
                </Link>
              );
            })}
          </section>
        ))}

        {visibleGroups.length === 0 ? (
          <p className="rounded-lg border border-dashed border-[var(--sa-border)] p-3 text-xs text-[var(--sa-muted)]">
            Tài khoản chưa được cấp quyền xem mô-đun nào.
          </p>
        ) : null}

        <div className="mt-auto space-y-2 pt-2">
          <div className="rounded-lg border border-[var(--sa-border)] bg-[var(--sa-panel-raised)] px-3 py-2">
            <p className="truncate text-xs font-semibold text-[var(--sa-text)]">{roleLabel}</p>
            <p className="truncate text-[11px] text-[var(--sa-muted)]">
              {apiAvailable ? "Phân quyền nền tảng" : "Chưa có API phân quyền"}
            </p>
          </div>
          <Link
            href="/admin"
            onClick={onNavigate}
            aria-label="Mở Merchant Admin"
            title="Mở Merchant Admin"
            className={cn(
              "flex min-h-11 w-full items-center gap-2 rounded-xl border border-[var(--sa-border)] px-3 text-sm font-medium text-[var(--sa-muted)] transition-colors hover:bg-[var(--sa-panel-raised)] hover:text-[var(--sa-text)]",
              SA_FOCUS,
            )}
          >
            <ExternalLink className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
            <span className="truncate">Merchant Admin</span>
          </Link>
        </div>
      </nav>
  );
}

export default function SuperAdminSidebar() {
  return (
    <aside className="hidden w-[248px] shrink-0 flex-col border-r border-[var(--sa-border)] bg-[var(--sa-panel)] min-[1025px]:flex">
      <div className="flex h-16 shrink-0 items-center border-b border-[var(--sa-border)] px-4">
        <SuperAdminBrand />
      </div>
      <SuperAdminNavigation scope="desktop" />
    </aside>
  );
}

/** Use the browser's modal dialog so background focus and Escape are handled
 * natively. It lives within the superadmin theme scope, not in document flow. */
export function SuperAdminMobileNavigation() {
  const pathname = usePathname();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);

  const closeMenu = useCallback(() => {
    if (dialogRef.current?.open) dialogRef.current.close();
    setOpen(false);
  }, []);

  const showMenu = () => {
    const dialog = dialogRef.current;
    if (!dialog || dialog.open) return;
    dialog.showModal();
    setOpen(true);
    closeRef.current?.focus();
  };

  useEffect(() => {
    // Also close when navigating back or via another programmatic route.
    if (dialogRef.current?.open) dialogRef.current.close();
  }, [pathname]);

  useEffect(() => {
    if (typeof window.matchMedia !== "function") return;
    const desktop = window.matchMedia("(min-width: 1025px)");
    const closeOnDesktop = () => {
      if (desktop.matches && dialogRef.current?.open) closeMenu();
    };
    desktop.addEventListener("change", closeOnDesktop);
    return () => desktop.removeEventListener("change", closeOnDesktop);
  }, [closeMenu]);

  useEffect(() => {
    if (!open) return;
    const root = document.documentElement;
    const previousOverflow = root.style.overflow;
    root.style.overflow = "hidden";
    return () => {
      if (root.style.overflow === "hidden") root.style.overflow = previousOverflow;
    };
  }, [open]);

  const onClosed = () => {
    setOpen(false);
    if (triggerRef.current?.getClientRects().length) triggerRef.current.focus();
  };

  return (
    <div className="shrink-0 min-[1025px]:hidden">
      <button
        ref={triggerRef}
        type="button"
        onClick={showMenu}
        aria-expanded={open}
        aria-controls="sa-mobile-navigation"
        aria-haspopup="dialog"
        aria-label="Mở điều hướng"
        className={cn("inline-flex h-11 w-11 items-center justify-center rounded-lg text-[var(--sa-muted)] hover:bg-[var(--sa-panel-raised)] hover:text-[var(--sa-text)]", SA_FOCUS)}
      >
        <Menu className="h-5 w-5" aria-hidden="true" />
      </button>
      <dialog
        ref={dialogRef}
        id="sa-mobile-navigation"
        aria-label="Điều hướng quản trị nền tảng"
        aria-modal="true"
        onClose={onClosed}
        onCancel={(event) => {
          event.preventDefault();
          closeMenu();
        }}
        onClick={(event) => {
          if (event.target === event.currentTarget) closeMenu();
        }}
        className="fixed inset-y-0 left-0 right-auto m-0 h-[100dvh] max-h-[100dvh] w-80 max-w-[90vw] overflow-hidden border-r border-[var(--sa-border)] bg-[var(--sa-panel)] p-0 text-[var(--sa-text)] shadow-2xl backdrop:bg-black/55"
      >
        <div className="flex h-full min-h-0 flex-col">
          <div className="flex h-16 shrink-0 items-center justify-between gap-2 border-b border-[var(--sa-border)] px-3">
            <SuperAdminBrand onNavigate={closeMenu} />
            <button
              ref={closeRef}
              type="button"
              onClick={closeMenu}
              aria-label="Đóng điều hướng"
              className={cn("inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-[var(--sa-muted)] hover:bg-[var(--sa-panel-raised)] hover:text-[var(--sa-text)]", SA_FOCUS)}
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
          <SuperAdminNavigation scope="mobile" onNavigate={closeMenu} />
        </div>
      </dialog>
    </div>
  );
}
