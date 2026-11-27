"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Building2,
  CreditCard,
  Users,
  ShieldCheck,
  ExternalLink,
} from "lucide-react";
import { cn } from "@/lib/utils";

const navigation = [
  { name: "Tổng quan Platform", href: "/superadmin", icon: LayoutDashboard },
  { name: "Quản lý Cửa Hàng (Tenants)", href: "/superadmin/tenants", icon: Building2 },
  { name: "Gói Cước SaaS (Plans)", href: "/superadmin/plans", icon: CreditCard },
  { name: "Người Dùng Hệ Thống", href: "/superadmin/users", icon: Users },
];

export default function SuperAdminSidebar() {
  const pathname = usePathname();

  return (
    <aside className="app-chrome-dark w-64 bg-slate-950 text-slate-100 flex flex-col shrink-0 border-r border-slate-800">
      <div className="h-16 flex items-center gap-3 px-6 border-b border-slate-800 bg-slate-900/50">
        <div className="p-2 bg-rose-600/20 text-rose-500 rounded-lg border border-rose-500/30">
          <ShieldCheck className="h-5 w-5" />
        </div>
        <div>
          <span className="font-bold text-base tracking-wide text-white block leading-tight">
            Super Admin
          </span>
          <span className="text-xs text-rose-400 font-medium">Platform HQ</span>
        </div>
      </div>

      <div className="flex-1 px-4 py-6 space-y-1.5 overflow-y-auto">
        <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 px-3 mb-2">
          Nền Tảng SaaS
        </div>
        {navigation.map((item) => {
          const isActive =
            item.href === "/superadmin"
              ? pathname === "/superadmin"
              : pathname.startsWith(item.href);

          return (
            <Link
              key={item.name}
              href={item.href}
              className={cn(
                "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-150",
                isActive
                  ? "bg-rose-600 text-white shadow-sm shadow-rose-950"
                  : "text-slate-300 hover:bg-slate-900 hover:text-white"
              )}
            >
              <item.icon className={cn("h-5 w-5 shrink-0", isActive ? "text-white" : "text-slate-400")} />
              <span>{item.name}</span>
            </Link>
          );
        })}
      </div>

      <div className="p-4 border-t border-slate-800/80 bg-slate-950/60">
        <Link
          href="/admin"
          className="flex items-center justify-between px-3 py-2 text-xs font-medium text-slate-400 hover:text-white hover:bg-slate-900 rounded-lg transition-colors border border-slate-800"
        >
          <span>Vào Merchant Admin</span>
          <ExternalLink className="h-3.5 w-3.5 text-slate-400" />
        </Link>
      </div>
    </aside>
  );
}
