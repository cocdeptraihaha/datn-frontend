"use client";

import Link from "next/link";
import Image from "next/image";
import { useQueryClient } from "@tanstack/react-query";
import { ShoppingCart, Eye, ImageOff } from "lucide-react";
import api from "@/lib/api";
import { queryKeys } from "@/lib/queries";

export interface ProductVariantData {
  id: number;
  sku: string;
  price: string | number;
  compare_at_price?: string | number | null;
  stock_quantity: number;
  options_summary?: Record<string, string> | null;
}

export interface ProductData {
  id: number;
  name: string;
  slug: string;
  brand?: string | null;
  base_price: string | number;
  category?: { id: number; name: string; slug: string } | null;
  thumbnail?: { media?: { url: string; original_name?: string } } | null;
  images?: Array<{ media?: { url: string; original_name?: string } }>;
  variants?: ProductVariantData[];
}

interface ProductCardProps {
  product: ProductData;
  showPrice?: boolean;
}

const formatPrice = new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format;

export default function ProductCard({ product, showPrice = true }: ProductCardProps) {
  const queryClient = useQueryClient();
  const identifier = product.slug || product.id;
  const productHref = `/products/${identifier}`;

  // Warm the detail query on hover so the product page paints from cache.
  const prefetchProduct = () => {
    if (typeof window !== "undefined" && window.location.pathname.startsWith("/admin")) return;
    void queryClient.prefetchQuery({
      queryKey: queryKeys.product(identifier),
      queryFn: async () => (await api.get(`/products/${identifier}`)).data,
      staleTime: 60_000,
    });
  };

  // Prefer the saved thumbnail, then the first gallery image. Products without
  // any saved media get a neutral empty state instead of a remote placeholder.
  const imageUrl =
    product.thumbnail?.media?.url || product.images?.[0]?.media?.url || null;

  const minPrice =
    product.variants && product.variants.length > 0
      ? Math.min(...product.variants.map((v) => Number(v.price)))
      : Number(product.base_price);

  const totalStock =
    product.variants && product.variants.length > 0
      ? product.variants.reduce((acc, v) => acc + (v.stock_quantity || 0), 0)
      : 10;

  const isOutOfStock = totalStock <= 0;

  return (
    <article
      onMouseEnter={prefetchProduct}
      onFocus={prefetchProduct}
      className="@container group relative flex flex-col overflow-hidden rounded-3xl border border-tenant-foreground/10 bg-tenant-surface shadow-sm shadow-tenant-foreground/[0.03] transition-all duration-300 hover:-translate-y-1 hover:shadow-xl hover:shadow-tenant-foreground/10"
    >
      <Link
        href={productHref}
        className="relative block aspect-square w-full overflow-hidden bg-tenant-background"
      >
        <div className="absolute left-3 right-3 top-3 z-10 flex flex-col items-start gap-1.5 max-sm:left-2 max-sm:right-2 max-sm:top-2">
          {product.category && (
            <span className="max-w-full truncate rounded-full bg-tenant-surface/90 px-2.5 py-1 text-[11px] font-semibold text-tenant-foreground/70 shadow-sm ring-1 ring-tenant-foreground/10 backdrop-blur max-sm:text-xs">
              {product.category.name}
            </span>
          )}
          {isOutOfStock && (
            <span className="max-w-full truncate rounded-full bg-rose-500 px-2.5 py-1 text-[11px] font-bold text-white shadow-sm max-sm:text-xs">
              Hết hàng
            </span>
          )}
        </div>

        {imageUrl ? (
          <Image
            src={imageUrl}
            alt={product.name}
            width={400}
            height={400}
            className="h-full w-full object-cover object-center transition-transform duration-500 group-hover:scale-[1.04]"
            unoptimized
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-tenant-surface text-tenant-foreground">
            <ImageOff className="h-8 w-8 text-tenant-foreground/30" aria-hidden="true" />
            <span className="text-xs font-medium sf-muted">Chưa có ảnh</span>
          </div>
        )}

        <div className="absolute inset-0 flex items-center justify-center bg-slate-900/0 opacity-0 transition-all duration-300 group-hover:bg-slate-900/10 group-hover:opacity-100">
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-tenant-surface text-tenant-foreground shadow-lg">
            <Eye className="h-5 w-5" />
          </span>
        </div>
      </Link>

      <div className="flex flex-1 flex-col p-4 max-sm:p-3">
        <div>
          {product.brand && (
            <span className="block max-w-full break-words text-[11px] font-semibold uppercase tracking-wider sf-muted max-sm:text-sm max-sm:tracking-normal">
              {product.brand}
            </span>
          )}
          <Link href={productHref}>
            <h3 className="mt-0.5 line-clamp-2 break-words text-sm font-semibold text-tenant-foreground transition-colors hover:underline hover:underline-offset-2 sm:text-base max-sm:text-base">
              {product.name}
            </h3>
          </Link>
        </div>

        <div className="mt-auto flex items-end justify-between gap-2 pt-4 max-sm:flex-col max-sm:items-stretch max-sm:gap-2 max-sm:pt-3">
          <div className="min-w-0 max-sm:w-full">
            {showPrice ? (
              <div className="whitespace-nowrap text-base font-bold tracking-tight text-tenant-foreground sm:text-lg max-sm:whitespace-normal max-sm:break-words max-sm:text-base">
                {formatPrice(minPrice)}
              </div>
            ) : null}
            {product.variants && product.variants.length > 1 && (
              <span className="text-[11px] sf-muted max-sm:text-sm">
                {product.variants.length} biến thể
              </span>
            )}
          </div>

          <Link
            href={productHref}
            aria-label={`Chọn mua ${product.name}`}
            title="Chọn mua"
            className="flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-tenant-primary px-2.5 text-xs font-semibold text-tenant-primary-foreground transition-colors hover:bg-tenant-primary/90 focus:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary focus-visible:ring-offset-2 focus-visible:ring-offset-tenant-surface max-sm:h-11 max-sm:min-h-11 max-sm:w-full max-sm:justify-center max-sm:px-3 max-sm:text-sm"
          >
            <ShoppingCart className="h-4 w-4" />
            {/* The label only appears once the card is wide enough for it. */}
            <span className="hidden @[13.5rem]:inline max-sm:inline">Chọn mua</span>
          </Link>
        </div>
      </div>
    </article>
  );
}
