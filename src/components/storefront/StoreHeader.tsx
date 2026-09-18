"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ShoppingBag, Search, Store, Menu, X, ShieldCheck } from "lucide-react";
import api from "@/lib/api";

interface StoreHeaderProps {
  tenantName?: string;
  cartCount?: number;
  onOpenCart?: () => void;
  categories?: Array<{ id: number; name: string; slug: string }>;
  selectedCategory?: string;
  onSelectCategory?: (slug: string) => void;
  searchQuery?: string;
  onSearchChange?: (q: string) => void;
}

export default function StoreHeader({
  tenantName = "Storefront",
  cartCount = 0,
  onOpenCart,
  categories = [],
  selectedCategory = "",
  onSelectCategory,
  searchQuery = "",
  onSearchChange,
}: StoreHeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-gray-100 shadow-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 gap-4">
          {/* Brand Logo */}
          <Link href="/" className="flex items-center gap-2.5 font-bold text-xl text-gray-900 tracking-tight shrink-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-600 flex items-center justify-center text-white shadow-md shadow-blue-500/20">
              <Store className="w-5 h-5" />
            </div>
            <span>{tenantName}</span>
          </Link>

          {/* Search bar */}
          {onSearchChange && (
            <div className="hidden sm:flex flex-1 max-w-md relative">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Tìm kiếm sản phẩm, thương hiệu..."
                className="w-full pl-10 pr-4 py-2 bg-gray-50 hover:bg-gray-100 focus:bg-white text-sm rounded-full border border-gray-200 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none transition-all"
              />
              <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            </div>
          )}

          {/* Right actions */}
          <div className="flex items-center gap-3">
            {/* Merchant Admin shortcut */}
            <Link
              href="/admin"
              className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-gray-600 bg-gray-50 hover:bg-gray-100 rounded-lg border border-gray-200 transition-colors"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-blue-600" />
              Quản trị Shop
            </Link>

            {/* Cart Button */}
            <button
              onClick={onOpenCart}
              className="relative p-2 text-gray-700 hover:text-blue-600 hover:bg-blue-50 rounded-full transition-colors flex items-center justify-center"
              title="Giỏ hàng"
            >
              <ShoppingBag className="w-6 h-6" />
              {cartCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 bg-blue-600 text-white text-[11px] font-bold w-5 h-5 rounded-full flex items-center justify-center ring-2 ring-white animate-in zoom-in">
                  {cartCount > 99 ? "99+" : cartCount}
                </span>
              )}
            </button>

            {/* Mobile menu toggle */}
            <button
              onClick={() => setMenuOpen(!menuOpen)}
              className="sm:hidden p-2 text-gray-600 hover:text-gray-900 rounded-lg"
            >
              {menuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>

        {/* Categories Bar */}
        {categories.length > 0 && (
          <div className="hidden sm:flex items-center gap-2 py-2 overflow-x-auto no-scrollbar border-t border-gray-50 text-sm">
            <button
              onClick={() => onSelectCategory && onSelectCategory("")}
              className={`px-3 py-1 rounded-full whitespace-nowrap transition-colors font-medium text-xs ${
                selectedCategory === ""
                  ? "bg-gray-900 text-white"
                  : "text-gray-600 hover:bg-gray-100"
              }`}
            >
              Tất cả
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                onClick={() => onSelectCategory && onSelectCategory(cat.slug)}
                className={`px-3 py-1 rounded-full whitespace-nowrap transition-colors font-medium text-xs ${
                  selectedCategory === cat.slug
                    ? "bg-blue-600 text-white"
                    : "text-gray-600 hover:bg-gray-100"
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>
        )}

        {/* Mobile Search & Categories Drawer */}
        {menuOpen && (
          <div className="sm:hidden py-3 border-t border-gray-100 space-y-3">
            {onSearchChange && (
              <div className="relative">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => onSearchChange(e.target.value)}
                  placeholder="Tìm kiếm sản phẩm..."
                  className="w-full pl-10 pr-4 py-2 bg-gray-50 text-sm rounded-lg border border-gray-200 outline-none"
                />
                <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
              </div>
            )}
            <div className="flex flex-wrap gap-1.5 pt-1">
              <button
                onClick={() => {
                  onSelectCategory && onSelectCategory("");
                  setMenuOpen(false);
                }}
                className={`px-2.5 py-1 rounded-md text-xs font-medium ${
                  selectedCategory === "" ? "bg-gray-900 text-white" : "bg-gray-100 text-gray-700"
                }`}
              >
                Tất cả
              </button>
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  onClick={() => {
                    onSelectCategory && onSelectCategory(cat.slug);
                    setMenuOpen(false);
                  }}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium ${
                    selectedCategory === cat.slug ? "bg-blue-600 text-white" : "bg-gray-100 text-gray-700"
                  }`}
                >
                  {cat.name}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </header>
  );
}
