"use client";

import Link from "next/link";
import Image from "next/image";
import { ShoppingCart, Eye } from "lucide-react";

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
  thumbnail?: { media?: { file_url: string; original_name: string } } | null;
  images?: Array<{ media?: { file_url: string; original_name: string } }>;
  variants?: ProductVariantData[];
}

interface ProductCardProps {
  product: ProductData;
}

const formatPrice = new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format;

export default function ProductCard({ product }: ProductCardProps) {
  const imageUrl =
    product.thumbnail?.media?.file_url ||
    product.images?.[0]?.media?.file_url ||
    "https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=500&auto=format&fit=crop&q=60";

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
    <div className="group relative bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-800 shadow-sm hover:shadow-xl hover:border-gray-200 dark:hover:border-gray-700 transition-all duration-300 flex flex-col overflow-hidden">
      <Link href={`/products/${product.slug || product.id}`} className="relative aspect-square w-full bg-gray-50 dark:bg-gray-800/50 overflow-hidden">
        <div className="absolute top-3 left-3 z-10 flex flex-col gap-1">
          {product.category && (
            <span className="px-2.5 py-1 bg-white/90 dark:bg-gray-900/90 backdrop-blur text-[11px] font-semibold text-gray-700 dark:text-gray-300 rounded-full shadow-sm">
              {product.category.name}
            </span>
          )}
          {isOutOfStock && (
            <span className="px-2.5 py-1 bg-rose-500 text-white text-[11px] font-bold rounded-full shadow-sm">
              Hết hàng
            </span>
          )}
        </div>

        <Image
          src={imageUrl}
          alt={product.name}
          width={400}
          height={400}
          className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-500"
          unoptimized
        />

        <div className="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
          <span className="p-2.5 bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-200 rounded-full shadow-lg hover:bg-tenant-primary dark:hover:bg-tenant-primary hover:text-white dark:hover:text-white transition-colors">
            <Eye className="w-5 h-5" />
          </span>
        </div>
      </Link>

      <div className="p-4 flex-1 flex flex-col justify-between">
        <div>
          {product.brand && (
            <span className="text-[11px] font-semibold uppercase tracking-wider text-gray-400 dark:text-gray-500">
              {product.brand}
            </span>
          )}
          <Link href={`/products/${product.slug || product.id}`}>
            <h3 className="font-semibold text-gray-900 dark:text-gray-100 line-clamp-2 text-sm sm:text-base hover:text-tenant-primary dark:hover:text-tenant-primary transition-colors mt-0.5">
              {product.name}
            </h3>
          </Link>
        </div>

        <div className="mt-3 pt-3 border-t border-gray-50 dark:border-gray-800/50 flex items-center justify-between">
          <div>
            <div className="text-base sm:text-lg font-bold text-gray-900 dark:text-white">
              {formatPrice(minPrice)}
            </div>
            {product.variants && product.variants.length > 1 && (
              <span className="text-[11px] text-gray-400 dark:text-gray-500">
                {product.variants.length} biến thể
              </span>
            )}
          </div>

          <Link
            href={`/products/${product.slug || product.id}`}
            className="p-2 bg-tenant-primary/10 dark:bg-tenant-primary/20 text-tenant-primary dark:text-tenant-primary hover:bg-tenant-primary dark:hover:bg-tenant-primary/100 hover:text-white dark:hover:text-white rounded-xl transition-colors font-medium text-xs flex items-center gap-1"
          >
            <ShoppingCart className="w-4 h-4" />
            <span className="hidden sm:inline">Chọn mua</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
