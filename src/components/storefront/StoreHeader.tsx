"use client";

import Link from "next/link";
import { useState } from "react";
import { ShoppingBag, Search, Store, Menu, X, ShieldCheck, User } from "lucide-react";
import { CommandPalette } from "./CommandPalette";

interface StoreHeaderProps {
  tenantName?: string;
  cartCount?: number;
  onOpenCart?: () => void;
  categories?: Array<{ id: number; name: string; slug: string }>;
  selectedCategory?: string;
  onSelectCategory?: (slug: string) => void;
  onSearchChange?: (q: string) => void;
}

export default function StoreHeader({
  tenantName = "Storefront",
  cartCount = 0,
  onOpenCart,
  categories = [],
  selectedCategory = "",
  onSelectCategory,
    onSearchChange,
}: StoreHeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 bg-white/95 dark:bg-gray-950/95 backdrop-blur border-b border-gray-100 dark:border-gray-800 shadow-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 gap-4">
          <Link href="/" className="flex items-center gap-2.5 font-bold text-xl text-gray-900 dark:text-white tracking-tight shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary rounded-lg">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr bg-tenant-primary flex items-center justify-center text-white shadow-md shadow-tenant-primary/20">
              <Store className="w-5 h-5" />
            </div>
            <span className="truncate max-w-[150px] sm:max-w-[250px]">{tenantName}</span>
          </Link>

          {onSearchChange && (
            <div className="hidden sm:flex flex-1 max-w-md relative">
              <button
                onClick={() => setIsCommandPaletteOpen(true)}
                className="w-full pl-10 pr-4 py-2 text-left bg-gray-50 dark:bg-gray-900 hover:bg-gray-100 dark:hover:bg-gray-800 text-sm text-gray-500 dark:text-gray-400 rounded-full border border-gray-200 dark:border-gray-700 transition-all flex items-center justify-between group"
              >
                <span>Tìm kiếm sản phẩm, thương hiệu...</span>
                <kbd className="hidden lg:inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-medium text-gray-400 dark:text-gray-500 bg-white dark:bg-gray-950 border border-gray-200 dark:border-gray-800 rounded">
                  <span className="text-xs">⌘</span>K
                </kbd>
              </button>
              <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none group-hover:text-tenant-primary transition-colors" />
            </div>
          )}

          <div className="flex items-center gap-3">
            <Link
              href="/admin"
              className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-gray-600 dark:text-gray-300 bg-gray-50 dark:bg-gray-900 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-tenant-primary dark:text-tenant-primary" />
              Quản trị Shop
            </Link>

            <Link
              href="/account"
              className="p-2 text-gray-700 dark:text-gray-200 hover:text-tenant-primary dark:hover:text-tenant-primary hover:bg-tenant-primary/10 dark:hover:bg-tenant-primary/20 rounded-full transition-colors flex items-center justify-center focus:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary"
              title="Tài khoản"
            >
              <User className="w-6 h-6" />
            </Link>

            <button
              onClick={onOpenCart}
              className="relative p-2 text-gray-700 dark:text-gray-200 hover:text-tenant-primary dark:hover:text-tenant-primary hover:bg-tenant-primary/10 dark:hover:bg-tenant-primary/20 rounded-full transition-colors flex items-center justify-center focus:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary"
              title="Giỏ hàng"
            >
              <ShoppingBag className="w-6 h-6" />
              {cartCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 bg-tenant-primary text-white text-[11px] font-bold w-5 h-5 rounded-full flex items-center justify-center ring-2 ring-white dark:ring-gray-950 animate-in zoom-in">
                  {cartCount > 99 ? "99+" : cartCount}
                </span>
              )}
            </button>

            <button
              onClick={() => setMenuOpen(!menuOpen)}
              className="sm:hidden p-2 text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white hover:bg-gray-50 dark:hover:bg-gray-900 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary transition-colors"
              aria-expanded={menuOpen}
              aria-label="Toggle menu"
            >
              {menuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>

        {categories.length > 0 && (
          <div className="hidden sm:flex items-center gap-2 py-2 overflow-x-auto no-scrollbar border-t border-gray-50 dark:border-gray-800/50 text-sm">
            <button
              onClick={() => onSelectCategory?.("")}
              className={`px-3 py-1 rounded-full whitespace-nowrap transition-colors font-medium text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary ${
                selectedCategory === ""
                  ? "bg-gray-900 dark:bg-gray-100 text-white dark:text-gray-900"
                  : "text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800"
              }`}
            >
              Tất cả
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                onClick={() => onSelectCategory?.(cat.slug)}
                className={`px-3 py-1 rounded-full whitespace-nowrap transition-colors font-medium text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary ${
                  selectedCategory === cat.slug
                    ? "bg-tenant-primary text-white"
                    : "text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800"
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>
        )}

        {menuOpen && (
          <div className="sm:hidden py-3 border-t border-gray-100 dark:border-gray-800 space-y-3 animate-in slide-in-from-top-2 duration-200">
            {onSearchChange && (
              <div className="relative">
                <button
                  onClick={() => {
                    setMenuOpen(false);
                    setIsCommandPaletteOpen(true);
                  }}
                  className="w-full pl-10 pr-4 py-2 text-left bg-gray-50 dark:bg-gray-900 text-gray-500 dark:text-gray-400 text-sm rounded-lg border border-gray-200 dark:border-gray-700 transition-colors"
                >
                  Tìm kiếm sản phẩm...
                </button>
                <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            )}
            <div className="flex flex-wrap gap-1.5 pt-1">
              <button
                onClick={() => {
                  onSelectCategory?.("");
                  setMenuOpen(false);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                  selectedCategory === ""
                    ? "bg-gray-900 dark:bg-gray-100 text-white dark:text-gray-900"
                    : "bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300"
                }`}
              >
                Tất cả
              </button>
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  onClick={() => {
                    onSelectCategory?.(cat.slug);
                    setMenuOpen(false);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                    selectedCategory === cat.slug
                      ? "bg-tenant-primary text-white"
                      : "bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300"
                  }`}
                >
                  {cat.name}
                </button>
              ))}
            </div>

            <Link
              href="/account"
              className="flex items-center justify-center gap-1.5 w-full py-2 mt-2 text-sm font-medium text-gray-600 dark:text-gray-300 bg-gray-50 dark:bg-gray-900 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 transition-colors"
            >
              <User className="w-4 h-4 text-tenant-primary dark:text-tenant-primary" />
              Tài khoản
            </Link>

            <Link
              href="/admin"
              className="flex items-center justify-center gap-1.5 w-full py-2 mt-2 text-sm font-medium text-gray-600 dark:text-gray-300 bg-gray-50 dark:bg-gray-900 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 transition-colors"
            >
              <ShieldCheck className="w-4 h-4 text-tenant-primary dark:text-tenant-primary" />
              Quản trị Shop
            </Link>
          </div>
        )}
      </div>

      <CommandPalette
        isOpen={isCommandPaletteOpen}
        onClose={() => setIsCommandPaletteOpen(false)}
      />
    </header>
  );
}
