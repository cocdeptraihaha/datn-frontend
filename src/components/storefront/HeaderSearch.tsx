"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Package, Search, X } from "lucide-react";
import { unwrapList } from "@/lib/apiEnvelope";
import { useProductsQuery } from "@/lib/queries";

interface ProductVariantItem {
  price?: string | number;
  stock_quantity?: number;
  available?: number;
}

interface ProductItem {
  id: number;
  name: string;
  slug?: string;
  brand?: string | null;
  base_price: string | number;
  category?: { id: number; name: string; slug: string } | null;
  thumbnail?: { media?: { url?: string } } | null;
  images?: Array<{ media?: { url?: string } }>;
  variants?: ProductVariantItem[];
}

const formatPrice = new Intl.NumberFormat("vi-VN", {
  style: "currency",
  currency: "VND",
}).format;

const SEARCH_DEBOUNCE_MS = 400;
const MAX_SUGGESTIONS = 8;
const SUGGESTIONS = ["Áo thun", "Giày", "Phụ kiện"];

const useDebouncedValue = (value: string, delay: number) => {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);

    return () => clearTimeout(timer);
  }, [value, delay]);

  return debounced;
};

const productImageUrl = (product: ProductItem): string | null =>
  product.thumbnail?.media?.url || product.images?.[0]?.media?.url || null;

const productPrice = (product: ProductItem): number => {
  const prices = (product.variants ?? [])
    .map((variant) => Number(variant.price))
    .filter((price) => Number.isFinite(price));

  return prices.length > 0 ? Math.min(...prices) : Number(product.base_price);
};

const productAvailability = (product: ProductItem): "in" | "out" | null => {
  if (!product.variants || product.variants.length === 0) return null;

  const supportsStock = product.variants.some(
    (variant) =>
      typeof variant.available === "number" || typeof variant.stock_quantity === "number",
  );
  if (!supportsStock) return null;

  const total = product.variants.reduce(
    (sum, variant) => sum + Number(variant.available ?? variant.stock_quantity ?? 0),
    0,
  );

  return total > 0 ? "in" : "out";
};

/**
 * Storefront search: a real input in the header whose remote suggestions drop
 * down below the field, so shoppers keep the page in view while they type.
 */
export default function HeaderSearch() {
  const router = useRouter();
  const listId = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  const trimmedQuery = query.trim();
  const debouncedQuery = useDebouncedValue(trimmedQuery, SEARCH_DEBOUNCE_MS);
  // Clearing the field should not wait for the debounce window.
  const effectiveQuery = trimmedQuery.length === 0 ? "" : debouncedQuery;
  const debouncing = trimmedQuery.length > 0 && trimmedQuery !== effectiveQuery;
  const hasSearch = effectiveQuery.length > 0;

  const searchParams = useMemo(
    () =>
      hasSearch
        ? { per_page: MAX_SUGGESTIONS, search: effectiveQuery, sort: "relevance" }
        : { per_page: MAX_SUGGESTIONS },
    [effectiveQuery, hasSearch],
  );

  const productsQuery = useProductsQuery(searchParams, open);
  const showError = open && !debouncing && productsQuery.isError;
  const loading = open && !showError && (debouncing || productsQuery.isPending);
  const settled = open && !debouncing && !productsQuery.isPending && !productsQuery.isError;

  const products = useMemo<ProductItem[]>(() => {
    if (!settled) return [];

    return unwrapList<ProductItem>(productsQuery.data).slice(0, MAX_SUGGESTIONS);
  }, [productsQuery.data, settled]);

  const activeResultIndex =
    activeIndex === null || products.length === 0
      ? -1
      : Math.min(activeIndex, products.length - 1);
  const activeResult = activeResultIndex >= 0 ? products[activeResultIndex] : undefined;

  // ⌘K / Ctrl+K focuses the field from anywhere on the page.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        inputRef.current?.focus();
        setActiveIndex(null);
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
        setActiveIndex(null);
      }
    };

    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, [open]);

  const goToProduct = (product: ProductItem) => {
    setOpen(false);
    setQuery("");
    setActiveIndex(null);
    inputRef.current?.blur();
    router.push(`/products/${product.slug || product.id}`);
  };

  const goToAllResults = (term: string) =>
    `/collections/all${term ? `?search=${encodeURIComponent(term)}` : ""}`;

  const submit = () => {
    if (activeResult) {
      goToProduct(activeResult);
      return;
    }

    setOpen(false);
    setActiveIndex(null);
    inputRef.current?.blur();
    router.push(goToAllResults(trimmedQuery));
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Escape") {
      setOpen(false);
      setActiveIndex(null);
      inputRef.current?.blur();
      return;
    }

    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (!open) setOpen(true);
      setActiveIndex((index) => {
        if (products.length === 0) return null;
        if (index === null) return 0;
        const current = Math.min(index, products.length - 1);
        return (current + 1) % products.length;
      });
      return;
    }

    if (event.key === "ArrowUp") {
      event.preventDefault();
      if (!open) setOpen(true);
      setActiveIndex((index) => {
        if (products.length === 0) return null;
        if (index === null) return products.length - 1;
        const current = Math.min(index, products.length - 1);
        return (current - 1 + products.length) % products.length;
      });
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
            setActiveIndex(null);
          }}
          onFocus={() => {
            setOpen(true);
            setActiveIndex(null);
          }}
          onKeyDown={onKeyDown}
          placeholder="Tìm kiếm sản phẩm, thương hiệu..."
          aria-label="Tìm kiếm sản phẩm"
          role="combobox"
          aria-expanded={showPanel}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={
            showPanel && activeResult ? `${listId}-${activeResult.id}` : undefined
          }
          autoComplete="off"
          className="h-11 w-full rounded-full border border-tenant-foreground/10 bg-tenant-background/90 pl-11 pr-24 text-sm text-tenant-foreground placeholder:text-tenant-foreground/50 transition-colors hover:border-tenant-foreground/20 focus:border-tenant-primary/40 focus:bg-tenant-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary/30 [&::-webkit-search-cancel-button]:hidden max-sm:h-12 max-sm:pr-14 max-sm:text-base"
        />
        {query ? (
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setActiveIndex(null);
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
            {showError ? (
              <div role="alert" className="flex flex-col items-center gap-2 px-4 py-8 text-center">
                <span className="max-w-full break-words text-sm font-medium text-tenant-foreground max-sm:text-base">
                  Không tìm được sản phẩm. Vui lòng thử lại.
                </span>
                <button
                  type="button"
                  onClick={() => {
                    void productsQuery.refetch?.();
                  }}
                  className="inline-flex min-h-11 items-center justify-center rounded-full bg-tenant-background px-4 text-sm font-semibold text-tenant-foreground transition-colors hover:bg-tenant-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary"
                >
                  Thử lại
                </button>
              </div>
            ) : loading ? (
              <div role="status" aria-live="polite" className="p-1">
                <span className="sr-only">Đang tải sản phẩm...</span>
                <div aria-hidden="true" className="space-y-1">
                  {Array.from({ length: 3 }).map((_, index) => (
                    <div key={index} className="flex animate-pulse items-center gap-3 px-2 py-2.5">
                      <div className="h-9 w-9 shrink-0 rounded-lg bg-tenant-background" />
                      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                        <div className="h-3 w-2/3 rounded-full bg-tenant-background" />
                        <div className="h-2.5 w-1/3 rounded-full bg-tenant-background" />
                      </div>
                      <div className="h-3 w-14 shrink-0 rounded-full bg-tenant-background" />
                    </div>
                  ))}
                </div>
              </div>
            ) : products.length === 0 ? (
              <div className="flex flex-col items-center gap-1.5 px-4 py-8 text-center">
                <span className="max-w-full break-words text-sm font-medium text-tenant-foreground max-sm:text-base">
                  {hasSearch
                    ? `Không tìm thấy sản phẩm cho “${effectiveQuery}”.`
                    : "Cửa hàng chưa có sản phẩm để tìm kiếm."}
                </span>
                {hasSearch ? (
                  <span className="max-w-full break-words text-xs sf-muted max-sm:text-sm">
                    Thử tìm {SUGGESTIONS.map((term) => `“${term}”`).join(", ")}.
                  </span>
                ) : null}
              </div>
            ) : (
              <>
                <p className="px-3 pb-1.5 pt-2 text-[11px] font-semibold uppercase tracking-wider sf-muted max-sm:text-sm">
                  {hasSearch ? "Kết quả tìm kiếm" : "Sản phẩm"}
                </p>
                <ul id={listId} role="listbox" aria-label="Kết quả tìm kiếm sản phẩm">
                  {products.map((product, index) => {
                    const isActive = index === activeResultIndex;
                    const imageUrl = productImageUrl(product);
                    const availability = productAvailability(product);
                    const price = productPrice(product);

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
                            className={`flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-lg ${
                              isActive
                                ? "bg-tenant-surface/20 text-tenant-primary-foreground"
                                : "bg-tenant-background text-tenant-foreground/60"
                            }`}
                          >
                            {imageUrl ? (
                              <Image
                                src={imageUrl}
                                alt=""
                                width={36}
                                height={36}
                                unoptimized
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <Package className="h-4 w-4" />
                            )}
                          </span>
                          <span className="flex min-w-0 flex-1 flex-col">
                            <span className="truncate text-sm font-medium max-sm:text-base">
                              {product.name}
                            </span>
                            <span className="flex min-w-0 items-center gap-1.5">
                              <span
                                className={`truncate text-xs max-sm:text-sm ${
                                  isActive ? "text-tenant-primary-foreground/80" : "sf-muted"
                                }`}
                              >
                                {product.category?.name || product.brand || "Sản phẩm"}
                              </span>
                              {availability ? (
                                <span
                                  className={`shrink-0 rounded-full px-1.5 py-0.5 text-[11px] font-semibold ${
                                    isActive
                                      ? "bg-tenant-surface/20 text-tenant-primary-foreground"
                                      : "bg-tenant-background text-tenant-foreground/70"
                                  }`}
                                >
                                  {availability === "out" ? "Hết hàng" : "Còn hàng"}
                                </span>
                              ) : null}
                            </span>
                          </span>
                          <span className="shrink-0 text-xs font-semibold max-sm:text-sm">
                            {Number.isFinite(price) ? formatPrice(price) : "Liên hệ"}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </>
            )}
          </div>

          {trimmedQuery ? (
            <Link
              href={goToAllResults(trimmedQuery)}
              onClick={() => {
                setOpen(false);
                inputRef.current?.blur();
              }}
              className="flex min-h-11 items-center gap-2 border-t border-tenant-foreground/10 px-3 py-2 text-sm font-semibold text-tenant-primary underline-offset-4 transition-colors hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary"
            >
              <span className="min-w-0 flex-1 truncate">
                Xem tất cả kết quả cho “{trimmedQuery}”
              </span>
              <ArrowRight className="h-4 w-4 shrink-0" />
            </Link>
          ) : null}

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
