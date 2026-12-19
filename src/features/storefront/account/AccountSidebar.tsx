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
    <aside className="w-full md:w-64 flex-shrink-0">
      <div className="bg-tenant-background rounded-lg p-6 mb-6">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 bg-tenant-primary rounded-full flex items-center justify-center text-tenant-primary-foreground">
            <User size={24} />
          </div>
          <div>
            <p className="font-semibold text-tenant-foreground">{customerName}</p>
            <p className="text-sm text-tenant-foreground/70">{email}</p>
          </div>
        </div>
      </div>

      <nav className="space-y-1">
        {ACCOUNT_TABS.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            onClick={() => onTabChange(key)}
            className={`w-full flex items-center gap-3 px-4 py-3 text-left rounded-md transition-colors ${
              activeTab === key
                ? "bg-tenant-primary text-tenant-primary-foreground font-medium"
                : "text-tenant-foreground/80 hover:bg-tenant-background"
            }`}
          >
            <Icon size={20} />
            {label}
          </button>
        ))}
        <button
          onClick={onLogout}
          className="w-full flex items-center gap-3 px-4 py-3 text-left rounded-md bg-red-50 text-red-700 hover:bg-red-100 transition-colors"
        >
          <LogOut size={20} />
          Đăng xuất
        </button>
      </nav>
    </aside>
  );
}
