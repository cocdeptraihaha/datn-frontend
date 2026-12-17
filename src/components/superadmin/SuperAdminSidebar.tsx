"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  Archive,
  ArrowLeftRight,
  BarChart3,
  Blocks,
  Building2,
  ClipboardList,
  CreditCard,
  ExternalLink,
  FileClock,
  FileText,
  Flag,
  Gauge,
  Globe2,
  LayoutDashboard,
  LayoutTemplate,
  LifeBuoy,
  Lock,
  Megaphone,
  Menu,
  QrCode,
  Receipt,
  Settings,
  ShieldCheck,
  Tag,
  Ticket,
  UserCog,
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
  superAdminOnly?: boolean;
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
        name: "Ứng dụng",
        short: "Ứng dụng",
        href: "/superadmin/apps",
        icon: Blocks,
        permission: PERMISSIONS.appsView,
        superAdminOnly: true,
      },
      {
        name: "Tài khoản",
        short: "Tài khoản",
        href: "/superadmin/users",
        icon: Users,
        permission: PERMISSIONS.usersView,
      },
      {
        name: "Vai trò & quyền",
        short: "Vai trò",
        href: "/superadmin/roles",
        icon: UserCog,
        permission: PERMISSIONS.rolesView,
      },
      {
        name: "Tên miền",
        short: "Tên miền",
        href: "/superadmin/domains",
        icon: Globe2,
        permission: PERMISSIONS.domainsView,
      },
      {
        name: "Truy cập hỗ trợ",
        short: "Hỗ trợ",
        href: "/superadmin/support-access",
        icon: LifeBuoy,
        permission: PERMISSIONS.supportAccessView,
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
    id: "website-builder",
    label: "Website Builder",
    items: [
      {
        name: "Mẫu giao diện",
        short: "Mẫu",
        href: "/superadmin/templates",
        icon: LayoutTemplate,
        permission: PERMISSIONS.templatesView,
      },
      {
        name: "Thành phần Puck",
        short: "Puck",
        href: "/superadmin/components",
        icon: Blocks,
        permission: PERMISSIONS.componentsView,
      },
      {
        name: "Cờ tính năng",
        short: "Cờ",
        href: "/superadmin/feature-flags",
        icon: Flag,
        permission: PERMISSIONS.featureFlagsView,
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
        name: "Tài nguyên & hạn mức",
        short: "Tài nguyên",
        href: "/superadmin/resource-usage",
        icon: Gauge,
        permission: PERMISSIONS.resourceUsageView,
      },
      {
        name: "Nhật ký kiểm toán",
        short: "Kiểm toán",
        href: "/superadmin/audit-logs",
        icon: FileText,
        permission: PERMISSIONS.auditLogsView,
      },
      {
        name: "Bảo mật",
        short: "Bảo mật",
        href: "/superadmin/security",
        icon: Lock,
        permission: PERMISSIONS.securityView,
      },
      {
        name: "Sao lưu & khôi phục",
        short: "Sao lưu",
        href: "/superadmin/backups",
        icon: Archive,
        permission: PERMISSIONS.backupsView,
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

/** Giữ icon FileClock được dùng cho mốc lịch sử nếu cần mở rộng. */
export const NAV_TIMESTAMP_ICON = FileClock;

export default function SuperAdminSidebar() {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const { can, role, roleLabel, apiAvailable } = useSuperAdminAccess();

  const visibleGroups = SUPERADMIN_NAVIGATION.map((group) => ({
    ...group,
    items: group.items.filter(
      (item) => (!item.superAdminOnly || role === "super_admin") && can(item.permission),
    ),
  })).filter((group) => group.items.length > 0);

  return (
    <aside className="flex w-full shrink-0 flex-col border-b border-[var(--sa-border)] bg-[var(--sa-panel)] min-[1025px]:w-[248px] min-[1025px]:border-b-0 min-[1025px]:border-r">
      <div className="flex h-16 shrink-0 items-center justify-between gap-2 border-b border-[var(--sa-border)] px-3 min-[1025px]:px-4">
        <Link href="/superadmin" className={cn("flex min-w-0 items-center gap-2.5 rounded-lg", SA_FOCUS)}>
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--sa-border)] bg-[var(--sa-panel-raised)] text-[var(--sa-accent)]">
            <ShieldCheck className="h-5 w-5" aria-hidden="true" />
          </span>
          <span className="min-w-0">
            <span className="block truncate text-sm font-bold leading-tight text-[var(--sa-text)]">
              Tenantify
            </span>
            <span className="block truncate text-[11px] leading-tight text-[var(--sa-muted)]">
              Super Admin Portal
            </span>
          </span>
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen((open) => !open)}
          aria-expanded={mobileOpen}
          aria-label={mobileOpen ? "Đóng điều hướng" : "Mở điều hướng"}
          className={cn(
            "inline-flex h-11 w-11 items-center justify-center rounded-lg text-[var(--sa-muted)] hover:bg-[var(--sa-panel-raised)] hover:text-[var(--sa-text)] min-[1025px]:hidden",
            SA_FOCUS,
          )}
        >
          {mobileOpen ? <X className="h-5 w-5" aria-hidden="true" /> : <Menu className="h-5 w-5" aria-hidden="true" />}
        </button>
      </div>

      <nav
        aria-label="Điều hướng quản trị"
        className={cn(
          "min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-3 py-4",
          mobileOpen ? "flex" : "hidden",
          "min-[1025px]:flex",
        )}
      >
        {visibleGroups.map((group) => (
          <section key={group.id} aria-labelledby={`sa-nav-${group.id}`} className="space-y-1">
            <h2
              id={`sa-nav-${group.id}`}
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
                  onClick={() => setMobileOpen(false)}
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
    </aside>
  );
}
