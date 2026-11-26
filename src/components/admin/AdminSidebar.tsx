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
  Globe,
  Palette,
  Store,
  Star,
  Users,
  UserRound,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useAdminAccess } from "@/components/admin/AdminAccessProvider";
import { useAdminPrefetch } from "@/lib/queries";

const navigation = [
  { name: "Tổng quan", href: "/admin", icon: LayoutDashboard, permission: "dashboard.view" },
  { name: "Cửa hàng trực tuyến", href: "/admin/online-store", icon: Globe, permission: "storefront.view" },
  { name: "Thiết kế trang", href: "/admin/online-store/pages", icon: Palette, permission: "site_pages.manage" },
  { name: "Đơn hàng", href: "/admin/orders", icon: ShoppingBag, permission: "orders.view" },
  { name: "Khách hàng", href: "/admin/customers", icon: UserRound, permission: "customers.view" },
  { name: "Danh mục", href: "/admin/categories", icon: FolderTree, permission: "categories.view" },
  { name: "Thuộc tính EAV", href: "/admin/attributes", icon: Sliders, permission: "attributes.view" },
  { name: "Sản phẩm & Biến thể", href: "/admin/products", icon: Package, permission: "products.view" },
  { name: "Đánh giá", href: "/admin/reviews", icon: Star, permission: "reviews.view" },
  { name: "Thư viện Media", href: "/admin/media", icon: ImageIcon, permission: "media.view" },
  { name: "Nhân viên", href: "/admin/staff", icon: Users, permission: "staff.manage" },
];

export default function AdminSidebar() {
  const pathname = usePathname();
  const { can, loading, domain } = useAdminAccess();
  const prefetch = useAdminPrefetch();
  const onOverview = pathname === "/admin";
  const storefrontUrl =
    domain && typeof window !== "undefined"
      ? `${window.location.protocol}//${domain}${window.location.port ? `:${window.location.port}` : ""}/`
      : null;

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
        {navigation.filter((item) => loading || can(item.permission)).map((item) => {
          const isActive =
            item.href === "/admin"
              ? pathname === "/admin"
              : pathname.startsWith(item.href);

          return (
            <Link
              key={item.name}
              href={item.href}
              onMouseEnter={() => !loading && prefetch(item.href)}
              onFocus={() => !loading && prefetch(item.href)}
              // Giữ history của khu admin "nông": chỉ mục đầu tiên rời Tổng
              // quan được push, các mục sau thay thế lẫn nhau. Nhờ vậy Back
              // luôn về /admin, và Back lần nữa sẽ rời khỏi ứng dụng thay vì
              // phát lại các danh mục đã ghé.
              replace={!onOverview || item.href === "/admin"}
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
        {storefrontUrl ? (
          <a
            href={storefrontUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-between px-3 py-2 text-xs font-medium text-slate-400 hover:text-white hover:bg-slate-800 rounded-md transition-colors"
          >
            <span>Xem Storefront</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        ) : null}
      </div>
    </aside>
  );
}
