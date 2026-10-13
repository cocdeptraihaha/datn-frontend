"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  FolderTree,
  Sliders,
  Package,
  Image as ImageIcon,
  ShoppingBag,
  ExternalLink,
  Store,
  Star,
} from "lucide-react";
import { cn } from "@/lib/utils";

const navigation = [
  { name: "Tổng quan", href: "/admin", icon: LayoutDashboard },
  { name: "Đơn hàng", href: "/admin/orders", icon: ShoppingBag },
  { name: "Danh mục", href: "/admin/categories", icon: FolderTree },
  { name: "Thuộc tính EAV", href: "/admin/attributes", icon: Sliders },
  { name: "Sản phẩm & Biến thể", href: "/admin/products", icon: Package },
  { name: "Đánh giá", href: "/admin/reviews", icon: Star },
  { name: "Thư viện Media", href: "/admin/media", icon: ImageIcon },
];

export default function AdminSidebar() {
  const pathname = usePathname();

  return (
    <aside className="w-64 bg-slate-900 text-slate-100 flex flex-col shrink-0 border-r border-slate-800">
      <div className="h-16 flex items-center gap-3 px-6 border-b border-slate-800">
        <Store className="h-6 w-6 text-indigo-400" />
        <div>
          <span className="font-bold text-base tracking-wide text-white block leading-tight">
            Tenant Admin
          </span>
          <span className="text-xs text-slate-400">Merchant Portal</span>
        </div>
      </div>

      <div className="flex-1 px-4 py-6 space-y-1 overflow-y-auto">
        <div className="text-xs font-semibold uppercase tracking-wider text-slate-400 px-3 mb-2">
          Quản trị Cửa Hàng
        </div>
        {navigation.map((item) => {
          const isActive =
            item.href === "/admin"
              ? pathname === "/admin"
              : pathname.startsWith(item.href);

          return (
            <Link
              key={item.name}
              href={item.href}
              className={cn(
                "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors",
                isActive
                  ? "bg-indigo-600 text-white shadow-sm"
                  : "text-slate-300 hover:bg-slate-800 hover:text-white"
              )}
            >
              <item.icon className={cn("h-5 w-5", isActive ? "text-white" : "text-slate-400")} />
              {item.name}
            </Link>
          );
        })}
      </div>

      <div className="p-4 border-t border-slate-800">
        <Link
          href="/"
          target="_blank"
          className="flex items-center justify-between px-3 py-2 text-xs font-medium text-slate-400 hover:text-white hover:bg-slate-800 rounded-md transition-colors"
        >
          <span>Xem Storefront</span>
          <ExternalLink className="h-3.5 w-3.5" />
        </Link>
      </div>
    </aside>
  );
}
