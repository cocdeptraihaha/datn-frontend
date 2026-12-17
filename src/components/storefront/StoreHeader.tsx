"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { ShoppingBag, Store, Menu, X, ShieldCheck, User } from "lucide-react";
import { unwrapData } from "@/lib/apiEnvelope";
import { useTenantInfoQuery } from "@/lib/queries";
import { useCustomerAuth } from "./CustomerAuthProvider";
import { useCustomerLogin } from "./CustomerLoginProvider";
import HeaderSearch from "./HeaderSearch";
import StorefrontBanners from "./StorefrontBanners";
import StorefrontSuspensionBanner from "./StorefrontSuspensionBanner";
import { useStorefrontTheme } from "./StorefrontThemeProvider";

interface StoreHeaderProps {
  tenantName?: string;
  cartCount?: number;
  onOpenCart?: () => void;
  categories?: Array<{ id: number; name: string; slug: string }>;
  selectedCategory?: string;
  onSelectCategory?: (slug: string) => void;
}

export default function StoreHeader({
  tenantName,
  cartCount = 0,
  onOpenCart,
  categories = [],
  selectedCategory = "",
  onSelectCategory,
}: StoreHeaderProps) {
  const params = useParams();
  const shop = typeof params.store === "string" ? params.store : "";
  const { banners } = useStorefrontTheme();
  const [menuOpen, setMenuOpen] = useState(false);
  const router = useRouter();
  const { account } = useCustomerAuth();
  const { openLogin } = useCustomerLogin();

  const handleAccountClick = () => {
    setMenuOpen(false);

    if (account) {
      router.push("/account");
    } else {
      openLogin();
    }
  };

  // Pages that render the header on their own (product, cart, checkout) do not
  // know the tenant name; the shared tenant query resolves it once per stale
  // window and reuses the same cache entry as the page chrome.
  // The shared tenant query also carries `status`/`open_for_sales`/`notice`
  // so the suspension banner is visible on every storefront page.
  const infoQuery = useTenantInfoQuery();
  const info = unwrapData<{ name?: string; store_name?: string }>(infoQuery.data);
  const resolvedName: string = info?.name || info?.store_name || "";

  const storeName = tenantName || resolvedName || "Cửa hàng";

  return (
    <>
      <StorefrontBanners placement="above-header" banners={banners} shop={shop} />
      <header className="sticky top-0 z-40 border-b border-slate-200/70 bg-tenant-surface/85 backdrop-blur-xl">
        <StorefrontSuspensionBanner />
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 py-2.5 md:h-16 md:flex-nowrap md:gap-5 md:py-0">
          <Link
            href="/"
            className="flex shrink-0 items-center gap-2.5 rounded-xl text-lg font-bold tracking-tight text-tenant-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary sm:text-xl"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-tenant-primary text-tenant-primary-foreground shadow-md shadow-tenant-primary/25">
              <Store className="h-5 w-5" />
            </span>
            <span className="max-w-[130px] truncate sm:max-w-[220px]">{storeName}</span>
          </Link>

          {/* Search stays in the header flow on every breakpoint; on phones it
              wraps to its own full-width row under the brand. */}
          <div className="order-last w-full md:order-none md:min-w-0 md:flex-1">
            <div className="md:mx-auto md:max-w-xl">
              <HeaderSearch />
            </div>
          </div>

          <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
            <Link
              href="/admin"
              className="hidden items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 transition-colors hover:border-tenant-primary/40 hover:text-tenant-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary md:inline-flex"
            >
              <ShieldCheck className="h-3.5 w-3.5 text-tenant-primary" />
              Quản trị Shop
            </Link>

            <button
              type="button"
              onClick={handleAccountClick}
              title={account ? "Tài khoản" : "Đăng nhập"}
              aria-label={account ? "Tài khoản" : "Đăng nhập"}
              className="flex h-10 cursor-pointer items-center gap-1.5 rounded-full px-2.5 text-slate-600 transition-colors hover:bg-tenant-primary/10 hover:text-tenant-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary"
            >
              <User className="h-5 w-5" />
              <span className="hidden text-xs font-semibold sm:inline">
                {account ? "Tài khoản" : "Đăng nhập"}
              </span>
            </button>

            <button
              type="button"
              onClick={onOpenCart}
              title="Giỏ hàng"
              className="relative flex h-10 w-10 cursor-pointer items-center justify-center rounded-full text-slate-600 transition-colors hover:bg-tenant-primary/10 hover:text-tenant-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary"
            >
              <ShoppingBag className="h-5 w-5" />
              {cartCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-tenant-primary text-[11px] font-bold text-tenant-primary-foreground ring-2 ring-tenant-surface">
                  {cartCount > 99 ? "99+" : cartCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setMenuOpen((open) => !open)}
              className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full text-slate-600 transition-colors hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary sm:hidden"
              aria-expanded={menuOpen}
              aria-label="Mở menu"
            >
              {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {categories.length > 0 && (
          <nav
            aria-label="Danh mục sản phẩm"
            className="no-scrollbar hidden items-center gap-2 overflow-x-auto pb-2.5 sm:flex"
          >
            <button
              type="button"
              onClick={() => onSelectCategory?.("")}
              className={`shrink-0 cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary ${
                selectedCategory === ""
                  ? "bg-tenant-primary text-tenant-primary-foreground shadow-sm shadow-tenant-primary/25"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900"
              }`}
            >
              Tất cả
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => onSelectCategory?.(cat.slug)}
                className={`shrink-0 cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary ${
                  selectedCategory === cat.slug
                    ? "bg-tenant-primary text-tenant-primary-foreground shadow-sm shadow-tenant-primary/25"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900"
                }`}
              >
                {cat.name}
              </button>
            ))}
          </nav>
        )}

        {menuOpen && (
          <div className="space-y-3 border-t border-slate-100 py-3 sm:hidden">
            <p className="px-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Danh mục
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  onSelectCategory?.("");
                  setMenuOpen(false);
                }}
                className={`cursor-pointer rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                  selectedCategory === ""
                    ? "bg-tenant-primary text-tenant-primary-foreground"
                    : "bg-slate-100 text-slate-600"
                }`}
              >
                Tất cả
              </button>
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    onSelectCategory?.(cat.slug);
                    setMenuOpen(false);
                  }}
                  className={`cursor-pointer rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                    selectedCategory === cat.slug
                      ? "bg-tenant-primary text-tenant-primary-foreground"
                      : "bg-slate-100 text-slate-600"
                  }`}
                >
                  {cat.name}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={handleAccountClick}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-tenant-surface py-2 text-sm font-semibold text-slate-600"
              >
                <User className="h-4 w-4 text-tenant-primary" />
                {account ? "Tài khoản" : "Đăng nhập"}
              </button>
              <Link
                href="/admin"
                onClick={() => setMenuOpen(false)}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-tenant-surface py-2 text-sm font-semibold text-slate-600"
              >
                <ShieldCheck className="h-4 w-4 text-tenant-primary" />
                Quản trị Shop
              </Link>
            </div>
          </div>
        )}
      </div>
      <StorefrontBanners placement="below-header" banners={banners} shop={shop} />
    </header>
    </>
  );
}
