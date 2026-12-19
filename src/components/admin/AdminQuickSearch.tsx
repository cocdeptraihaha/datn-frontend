"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Search, X } from "lucide-react";
import { useAdminAccess } from "@/components/admin/AdminAccessProvider";
import {
  adminNavItems,
  canShowAdminNavSearchItem,
} from "@/components/admin/adminNav";

const MAX_RESULTS = 6;

export default function AdminQuickSearch() {
  const router = useRouter();
  const { loading, stores, role, can } = useAdminAccess();
  const ownsAnyStore = stores.some((store) => store.role === "owner");
  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const isShortcut =
        (event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k";
      if (isShortcut) {
        event.preventDefault();
        searchRef.current?.focus();
      }
      if (event.key === "Escape") {
        setSearchOpen(false);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const term = query.trim().toLowerCase();
  const results = term
    ? adminNavItems
        .filter(
          (item) =>
            canShowAdminNavSearchItem(item, { role, loading, ownsAnyStore, can }) &&
            (item.name.toLowerCase().includes(term) ||
              item.description.toLowerCase().includes(term)),
        )
        .slice(0, MAX_RESULTS)
    : [];

  const goTo = (href: string) => {
    setQuery("");
    setSearchOpen(false);
    router.push(href);
  };

  const handleSearchSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (results.length > 0) goTo(results[0].href);
  };

  return (
    <form onSubmit={handleSearchSubmit} className="relative w-full max-w-md">
      <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--app-muted-foreground)]" />
      <input
        ref={searchRef}
        value={query}
        onChange={(event) => {
          setQuery(event.target.value);
          setSearchOpen(true);
        }}
        onFocus={() => setSearchOpen(true)}
        onBlur={() => window.setTimeout(() => setSearchOpen(false), 120)}
        placeholder="Tìm kiếm nhanh…"
        aria-label="Tìm kiếm nhanh trong khu quản trị"
        className="h-10 w-full rounded-xl border border-[var(--app-input)] bg-[var(--app-canvas)] pl-10 pr-20 text-sm text-[var(--app-card-foreground)] transition-colors placeholder:text-[var(--app-muted-foreground)] focus:border-[var(--app-focus)] focus:bg-[var(--app-card)] focus:outline-none focus:ring-2 focus:ring-[var(--app-focus)]"
      />
      {query ? (
        <button
          type="button"
          onClick={() => {
            setQuery("");
            searchRef.current?.focus();
          }}
          className="absolute right-14 top-1/2 -translate-y-1/2 rounded-md p-1 text-[var(--app-muted-foreground)] transition-colors hover:text-[var(--app-card-foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]"
          aria-label="Xóa tìm kiếm"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      ) : null}
      <kbd className="pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 rounded-md border border-[var(--app-border)] bg-[var(--app-muted)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--app-muted-foreground)] sm:block">
        ⌘K
      </kbd>

      {searchOpen && query.trim() ? (
        <div className="absolute left-0 right-0 top-12 overflow-hidden rounded-xl border border-[var(--app-border)] bg-[var(--app-popover)] text-[var(--app-popover-foreground)] shadow-pop">
          {results.length === 0 ? (
            <p className="px-4 py-6 text-center text-sm text-[var(--app-muted-foreground)]">
              Không tìm thấy mục phù hợp.
            </p>
          ) : (
            <ul className="divide-y divide-[var(--app-border)]">
              {results.map((item) => (
                <li key={item.href}>
                  <button
                    type="button"
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => goTo(item.href)}
                    className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-[var(--app-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]"
                  >
                    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--app-accent)] text-[var(--app-accent-foreground)]">
                      <item.icon className="h-4 w-4" />
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium text-[var(--app-popover-foreground)]">
                        {item.name}
                      </span>
                      <span className="block truncate text-xs text-[var(--app-muted-foreground)]">
                        {item.description}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}
    </form>
  );
}
