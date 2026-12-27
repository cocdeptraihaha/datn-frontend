"use client";

import { User } from "lucide-react";

interface StoreHeaderMobileMenuProps {
  categories: Array<{ id: number; name: string; slug: string }>;
  selectedCategory: string;
  hasAccount: boolean;
  onSelectCategory?: (slug: string) => void;
  onAccountClick: () => void;
  onClose: () => void;
}

export default function StoreHeaderMobileMenu({
  categories,
  selectedCategory,
  hasAccount,
  onSelectCategory,
  onAccountClick,
  onClose,
}: StoreHeaderMobileMenuProps) {
  return (
    <div className="space-y-3 border-t border-tenant-foreground/10 pb-4 pt-3 sm:hidden">
      <p className="px-1 text-sm font-semibold uppercase tracking-wider sf-muted">
        Danh mục
      </p>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          aria-current={selectedCategory === "all" ? "page" : undefined}
          onClick={() => {
            onSelectCategory?.("");
            onClose();
          }}
          className={`inline-flex min-h-11 max-w-full cursor-pointer items-center whitespace-normal break-words rounded-full px-4 text-left text-sm font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary ${
            selectedCategory === "all"
              ? "bg-tenant-primary text-tenant-primary-foreground"
              : "bg-tenant-background text-tenant-foreground/70"
          }`}
        >
          Tất cả
        </button>
        {categories.map((cat) => (
          <button
            key={cat.id}
            type="button"
            aria-current={selectedCategory === cat.slug ? "page" : undefined}
            onClick={() => {
              onSelectCategory?.(cat.slug);
              onClose();
            }}
            className={`inline-flex min-h-11 max-w-full cursor-pointer items-center whitespace-normal break-words rounded-full px-4 text-left text-sm font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary ${
              selectedCategory === cat.slug
                ? "bg-tenant-primary text-tenant-primary-foreground"
                : "bg-tenant-background text-tenant-foreground/70"
            }`}
          >
            {cat.name}
          </button>
        ))}
      </div>

      <div className="pt-1">
        <button
          type="button"
          onClick={onAccountClick}
          className="flex min-h-12 w-full items-center justify-center gap-1.5 rounded-xl border border-tenant-foreground/10 bg-tenant-surface px-4 py-3 text-base font-semibold text-tenant-foreground/80 focus:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary"
        >
          <User className="h-4 w-4 text-tenant-foreground" />
          {hasAccount ? "Tài khoản" : "Đăng nhập"}
        </button>
      </div>
    </div>
  );
}
