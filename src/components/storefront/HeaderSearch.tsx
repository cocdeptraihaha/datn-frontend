"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Package, Search, X } from "lucide-react";
import { unwrapList } from "@/lib/apiEnvelope";
import { useProductsQuery } from "@/lib/queries";

interface ProductItem {
  id: number;
  name: string;
  slug: string;
  brand?: string | null;
  base_price: string | number;
  category?: { id: number; name: string; slug: string } | null;
}

const formatPrice = new Intl.NumberFormat("vi-VN", {
  style: "currency",
  currency: "VND",
}).format;

const SUGGESTIONS = ["Áo thun", "Giày", "Phụ kiện"];

/**
 * Storefront search: a real input in the header whose results drop down below
 * the field, so shoppers keep the page in view while they type.
 */
export default function HeaderSearch() {
  const router = useRouter();
  const listId = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);

  // Fetch on first open; reopening within the stale window reuses the cache.
  const productsQuery = useProductsQuery({ per_page: 50 }, open);
  const products = useMemo<ProductItem[]>(
    () => unwrapList<ProductItem>(productsQuery.data),
    [productsQuery.data],
  );
  const loading = open && productsQuery.isPending;

  const results = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return products.slice(0, 8);

    return products
      .filter(
        (product) =>
          product.name.toLowerCase().includes(term) ||
          (product.brand ?? "").toLowerCase().includes(term) ||
          (product.category?.name ?? "").toLowerCase().includes(term),
      )
      .slice(0, 8);
  }, [products, query]);

  // ⌘K / Ctrl+K focuses the field from anywhere on the page.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        inputRef.current?.focus();
        setOpen(true);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // Clicking anywhere else closes the results panel.
  useEffect(() => {
    if (!open) return;

    const onPointerDown = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };

    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, [open]);

  const goToProduct = (product: ProductItem) => {
    setOpen(false);
    setQuery("");
    inputRef.current?.blur();
    router.push(`/products/${product.slug || product.id}`);
  };

  const submit = () => {
    if (results[activeIndex]) {
      goToProduct(results[activeIndex]);
      return;
    }

    setOpen(false);
    router.push("/collections/all");
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Escape") {
      setOpen(false);
      inputRef.current?.blur();
      return;
    }

    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (!open) setOpen(true);
      setActiveIndex((index) => (results.length === 0 ? 0 : (index + 1) % results.length));
      return;
    }

    if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((index) =>
        results.length === 0 ? 0 : (index - 1 + results.length) % results.length,
      );
      return;
    }

    if (event.key === "Enter") {
      event.preventDefault();
      submit();
    }
  };

  const showPanel = open;

  return (
    <div ref={containerRef} className="relative w-full">
      <div className="relative">
        <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-tenant-foreground/50" />
        <input
          ref={inputRef}
          type="search"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setActiveIndex(0);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
          placeholder="Tìm kiếm sản phẩm, thương hiệu..."
          aria-label="Tìm kiếm sản phẩm"
          role="combobox"
          aria-expanded={showPanel}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={
            showPanel && results[activeIndex] ? `${listId}-${results[activeIndex].id}` : undefined
          }
          autoComplete="off"
          className="h-11 w-full rounded-full border border-tenant-foreground/10 bg-tenant-background/90 pl-11 pr-24 text-sm text-tenant-foreground placeholder:text-tenant-foreground/50 transition-colors hover:border-tenant-foreground/20 focus:border-tenant-primary/40 focus:bg-tenant-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary/30 [&::-webkit-search-cancel-button]:hidden max-sm:h-12 max-sm:pr-14 max-sm:text-base"
        />
        {query ? (
          <button
            type="button"
            onClick={() => {
              setQuery("");
              inputRef.current?.focus();
            }}
            aria-label="Xóa nội dung tìm kiếm"
            className="absolute right-2.5 top-1/2 flex h-7 w-7 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-tenant-foreground/50 transition-colors hover:bg-tenant-background hover:text-tenant-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary max-sm:right-1 max-sm:h-11 max-sm:w-11 max-sm:min-w-11"
          >
            <X className="h-4 w-4" />
          </button>
        ) : (
          <kbd className="pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 items-center gap-1 rounded-md border border-tenant-foreground/10 bg-tenant-surface px-1.5 py-0.5 text-[10px] font-medium text-tenant-foreground/50 sm:inline-flex">
            <span className="text-xs">⌘</span>K
          </kbd>
        )}
      </div>

      {showPanel && (
        <div className="absolute inset-x-0 top-full z-50 mt-2 overflow-hidden rounded-2xl border border-tenant-foreground/10 bg-tenant-surface shadow-xl shadow-tenant-foreground/10">
          <div className="max-h-[min(60vh,26rem)] overflow-y-auto p-2">
            {loading ? (
              <div className="flex items-center justify-center gap-2 py-8 text-sm sf-muted max-sm:text-base">
                <Loader2 className="h-4 w-4 animate-spin text-tenant-foreground" />
                Đang tải sản phẩm...
              </div>
            ) : results.length === 0 ? (
              <div className="flex flex-col items-center gap-1.5 px-4 py-8 text-center">
                <span className="max-w-full break-words text-sm font-medium text-tenant-foreground max-sm:text-base">
                  {products.length === 0
                    ? "Cửa hàng chưa có sản phẩm để tìm kiếm."
                    : `Không tìm thấy sản phẩm cho “${query}”.`}
                </span>
                {products.length > 0 && (
                  <span className="max-w-full break-words text-xs sf-muted max-sm:text-sm">
                    Thử tìm {SUGGESTIONS.map((term) => `“${term}”`).join(", ")}.
                  </span>
                )}
              </div>
            ) : (
              <>
                <p className="px-3 pb-1.5 pt-2 text-[11px] font-semibold uppercase tracking-wider sf-muted max-sm:text-sm">
                  {query.trim() ? "Kết quả tìm kiếm" : "Sản phẩm"}
                </p>
                <ul id={listId} role="listbox" aria-label="Kết quả tìm kiếm sản phẩm">
                  {results.map((product, index) => {
                    const isActive = index === activeIndex;

                    return (
                      <li key={product.id}>
                        <button
                          id={`${listId}-${product.id}`}
                          type="button"
                          role="option"
                          aria-selected={isActive}
                          onMouseEnter={() => setActiveIndex(index)}
                          onClick={() => goToProduct(product)}
                          className={`flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary ${
                            isActive
                              ? "bg-tenant-primary text-tenant-primary-foreground"
                              : "text-tenant-foreground hover:bg-tenant-background"
                          }`}
                        >
                          <span
                            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                              isActive
                                ? "bg-tenant-surface/20 text-tenant-primary-foreground"
                                : "bg-tenant-background text-tenant-foreground/60"
                            }`}
                          >
                            <Package className="h-4 w-4" />
                          </span>
                          <span className="flex min-w-0 flex-1 flex-col">
                            <span className="truncate text-sm font-medium max-sm:text-base">{product.name}</span>
                            <span
                              className={`truncate text-xs max-sm:text-sm ${
                                isActive ? "text-tenant-primary-foreground/80" : "sf-muted"
                              }`}
                            >
                              {product.category?.name || product.brand || "Sản phẩm"}
                            </span>
                          </span>
                          <span className="shrink-0 text-xs font-semibold max-sm:text-sm">
                            {formatPrice(Number(product.base_price))}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </>
            )}
          </div>

          <div className="flex items-center justify-between border-t border-tenant-foreground/10 bg-tenant-background/70 px-3 py-2 text-[11px] sf-muted max-sm:hidden">
            <span className="flex items-center gap-2">
              <kbd className="rounded border border-tenant-foreground/10 bg-tenant-surface px-1.5 py-0.5 font-sans shadow-sm">
                ↑↓
              </kbd>
              <kbd className="rounded border border-tenant-foreground/10 bg-tenant-surface px-1.5 py-0.5 font-sans shadow-sm">
                Enter
              </kbd>
              để chọn
            </span>
            <span className="flex items-center gap-1.5">
              <kbd className="rounded border border-tenant-foreground/10 bg-tenant-surface px-1.5 py-0.5 font-sans shadow-sm">
                Esc
              </kbd>
              để đóng
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
