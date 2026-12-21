"use client";

import { Bell, LogOut, MapPin, Package, User, type LucideIcon } from "lucide-react";

export type AccountTab = "orders" | "profile" | "address" | "notices";

const ACCOUNT_TABS: Array<{ key: AccountTab; label: string; icon: LucideIcon }> = [
  { key: "orders", label: "Lịch sử đơn hàng", icon: Package },
  { key: "notices", label: "Thông báo thanh toán", icon: Bell },
  { key: "address", label: "Địa chỉ giao hàng", icon: MapPin },
  { key: "profile", label: "Hồ sơ", icon: User },
];

interface AccountSidebarProps {
  customerName: string;
  email?: string | null;
  activeTab: AccountTab;
  onTabChange: (tab: AccountTab) => void;
  onLogout: () => void;
}

export default function AccountSidebar({
  customerName,
  email,
  activeTab,
  onTabChange,
  onLogout,
}: AccountSidebarProps) {
  return (
    <aside className="w-full min-w-0 flex-shrink-0 md:w-64">
      <div className="mb-3 rounded-lg bg-tenant-background p-4 md:mb-6 md:p-6">
        <div className="flex items-center gap-3 md:gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-tenant-primary text-tenant-primary-foreground">
            <User size={24} aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="break-words font-semibold text-tenant-foreground">{customerName}</p>
            <p className="break-words text-sm text-tenant-foreground/70">{email}</p>
          </div>
        </div>
      </div>

      <nav className="flex gap-1 overflow-x-auto pb-1 md:flex-col md:overflow-visible md:pb-0">
        {ACCOUNT_TABS.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            type="button"
            aria-current={activeTab === key ? "page" : undefined}
            onClick={() => onTabChange(key)}
            className={`inline-flex min-h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-md px-3 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary md:w-full md:gap-3 md:px-4 ${
              activeTab === key
                ? "bg-tenant-primary font-medium text-tenant-primary-foreground"
                : "text-tenant-foreground/80 hover:bg-tenant-background"
            }`}
          >
            <Icon size={20} className="shrink-0" aria-hidden="true" />
            {label}
          </button>
        ))}
        <button
          type="button"
          onClick={onLogout}
          className="inline-flex min-h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-md bg-red-50 px-3 py-2.5 text-left text-red-700 transition-colors hover:bg-red-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary md:w-full md:gap-3 md:px-4"
        >
          <LogOut size={20} className="shrink-0" aria-hidden="true" />
          Đăng xuất
        </button>
      </nav>
    </aside>
  );
}
