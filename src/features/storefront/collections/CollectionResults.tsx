"use client";

import { ShoppingBag } from "lucide-react";
import ProductCard, { type ProductData } from "@/components/storefront/ProductCard";

interface CollectionResultsProps {
  loading: boolean;
  errored: boolean;
  products: ProductData[];
  hasSearch: boolean;
  searchQuery: string;
  page: number;
  lastPage: number;
  onRetry: () => void;
  onPageChange: (page: number) => void;
}

export default function CollectionResults({
  loading,
  errored,
  products,
  hasSearch,
  searchQuery,
  page,
  lastPage,
  onRetry,
  onPageChange,
}: CollectionResultsProps) {
  return (
    <>
      {loading ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 sm:gap-6 xl:grid-cols-4">
          {Array.from({ length: 8 }).map((_, index) => (
            <div
              key={index}
              className="overflow-hidden rounded-3xl border border-tenant-foreground/10 bg-tenant-surface shadow-sm"
            >
              <div className="aspect-square w-full animate-pulse bg-tenant-background" />
              <div className="space-y-2 p-4">
                <div className="h-3 w-2/3 animate-pulse rounded-full bg-tenant-background" />
                <div className="h-4 w-1/2 animate-pulse rounded-full bg-tenant-background" />
              </div>
            </div>
          ))}
        </div>
      ) : errored ? (
        <div
          role="alert"
          className="flex flex-col items-center gap-3 rounded-3xl border border-dashed border-tenant-foreground/10 bg-tenant-surface/70 px-4 py-20 text-center sf-muted"
        >
          <p className="max-w-full break-words text-sm font-medium sf-muted">
            Không thể tải sản phẩm. Vui lòng thử lại.
          </p>
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex min-h-11 items-center justify-center rounded-full bg-tenant-primary px-4 text-sm font-semibold text-tenant-primary-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary focus-visible:ring-offset-2 focus-visible:ring-offset-tenant-surface"
          >
            Thử lại
          </button>
        </div>
      ) : products.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-3xl border border-dashed border-tenant-foreground/10 bg-tenant-surface/70 px-4 py-20 text-center sf-muted">
          <ShoppingBag className="h-10 w-10" />
          <p className="max-w-full break-words text-sm font-medium sf-muted">
            {hasSearch
              ? `Không tìm thấy sản phẩm cho “${searchQuery}”.`
              : "Chưa có sản phẩm nào"}
          </p>
          <p className="max-w-full break-words text-xs">
            {hasSearch
              ? "Hãy thử từ khóa khác hoặc chọn danh mục khác."
              : "Hãy thử chọn một danh mục khác."}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 sm:gap-6 xl:grid-cols-4">
          {products.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}

      {lastPage > 1 ? (
        <div className="mt-8 flex items-center justify-center gap-3 text-sm">
          <button
            type="button"
            onClick={() => onPageChange(Math.max(1, page - 1))}
            disabled={page <= 1 || loading}
            className="inline-flex min-h-11 items-center justify-center rounded-lg border border-tenant-foreground/10 bg-tenant-surface px-3 py-1.5 text-xs font-medium text-tenant-foreground disabled:opacity-40 focus:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary"
          >
            Trang trước
          </button>
          <span className="text-xs sf-muted">
            Trang {page} / {lastPage}
          </span>
          <button
            type="button"
            onClick={() => onPageChange(Math.min(lastPage, page + 1))}
            disabled={page >= lastPage || loading}
            className="inline-flex min-h-11 items-center justify-center rounded-lg border border-tenant-foreground/10 bg-tenant-surface px-3 py-1.5 text-xs font-medium text-tenant-foreground disabled:opacity-40 focus:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary"
          >
            Trang sau
          </button>
        </div>
      ) : null}
    </>
  );
}
