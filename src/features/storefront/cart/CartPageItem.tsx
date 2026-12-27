"use client";

import Link from "next/link";
import ProductThumbnail from "@/components/storefront/ProductThumbnail";
import { Trash2 } from "lucide-react";
import { formatCartPrice } from "./cart-math";
import { cartStockLimit, formatCartVariantOptions } from "./cart-item";
import type { CartItemData } from "./cart-types";
import CartQuantityControl from "./CartQuantityControl";

interface CartPageItemProps {
  item: CartItemData;
  updating: boolean;
  saving: boolean;
  cartBlocked: boolean;
  growthBlocked?: boolean;
  skuExpanded: boolean;
  onToggleSku: () => void;
  onDecrement: () => void;
  onIncrement: () => void;
  onRemove: () => void;
}

export default function CartPageItem({
  item,
  updating,
  saving,
  cartBlocked,
  growthBlocked = false,
  skuExpanded,
  onToggleSku,
  onDecrement,
  onIncrement,
  onRemove,
}: CartPageItemProps) {
  const sku = item.variant?.sku ?? "";
  const isLongSku = sku.length > 18;

  const stockLimit = cartStockLimit(item.variant?.stock_quantity);

  return (
    <div className="p-4 sm:p-6 flex gap-4 sm:gap-6 items-center max-sm:flex-wrap max-sm:items-start max-sm:gap-3">
      <div className="relative w-20 h-20 sm:w-24 sm:h-24 shrink-0 max-sm:w-18 max-sm:h-18">
        <ProductThumbnail
          url={item.variant?.product?.thumbnail?.media?.url ?? null}
          alt={item.variant?.product?.name || "Product"}
          fill
          className="rounded-2xl bg-tenant-background border border-tenant-foreground/10 object-cover"
        />
      </div>

      <div className="flex-1 min-w-0">
        <Link
          href={`/products/${item.variant?.product?.slug || item.variant?.product?.id}`}
          className="font-bold text-tenant-foreground hover:underline hover:underline-offset-2 text-sm sm:text-base line-clamp-1 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary max-sm:block max-sm:min-h-11 max-sm:break-words max-sm:text-base max-sm:line-clamp-none"
        >
          {item.variant?.product?.name}
        </Link>
        {stockLimit === 0 ? (
          <p className="mt-1 text-xs font-medium text-rose-600" role="status">Hết hàng hoặc ngừng bán. Vui lòng xóa khỏi giỏ.</p>
        ) : stockLimit !== null && item.quantity > stockLimit ? (
          <p className="mt-1 text-xs font-medium text-rose-600" role="status">Chỉ còn {stockLimit} sản phẩm. Giảm số lượng để tiếp tục.</p>
        ) : stockLimit !== null && item.quantity === stockLimit ? (
          <p className="mt-1 text-xs sf-muted" role="status">Đã đạt số lượng tối đa ({stockLimit}).</p>
        ) : stockLimit === null ? (
          <p className="mt-1 text-xs sf-muted" role="status">Chưa xác nhận tồn kho.</p>
        ) : null}
        {item.variant?.options_summary && (
          <p className="text-xs sf-muted mt-1 max-sm:text-sm max-sm:break-words">
            Phân loại:{" "}
            {formatCartVariantOptions(item.variant.options_summary)}
          </p>
        )}
        <p
          id={`cart-page-sku-${item.id}`}
          className={`text-xs sf-muted mt-0.5 max-sm:text-sm max-sm:break-all ${
            isLongSku && !skuExpanded ? "max-sm:line-clamp-1" : ""
          }`}
        >
          SKU: {sku}
        </p>
        {isLongSku ? (
          <button
            type="button"
            onClick={onToggleSku}
            aria-expanded={skuExpanded}
            aria-controls={`cart-page-sku-${item.id}`}
            className="mt-1 hidden min-h-11 min-w-11 items-center text-sm font-medium text-tenant-foreground underline underline-offset-2 rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary max-sm:inline-flex"
          >
            {skuExpanded ? "Thu gọn SKU" : "Xem SKU đầy đủ"}
          </button>
        ) : null}

        <div className="text-sm font-extrabold text-tenant-foreground mt-2 max-sm:text-base max-sm:whitespace-nowrap">
          {formatCartPrice(Number(item.variant?.price || 0))}
        </div>
      </div>

      <div className="flex flex-col items-end gap-3 max-sm:w-full max-sm:flex-row max-sm:items-center max-sm:justify-between max-sm:gap-2 max-sm:border-t max-sm:border-tenant-foreground/10 max-sm:pt-3">
        <CartQuantityControl
          variant="page"
          quantity={item.quantity}
          stockLimit={stockLimit}
          pending={updating}
          blocked={cartBlocked}
          growthBlocked={growthBlocked}
          onDecrement={onDecrement}
          onIncrement={onIncrement}
        />

        <button
          onClick={onRemove}
          disabled={updating || saving || cartBlocked}
          aria-label={`Xóa ${item.variant?.product?.name || "sản phẩm"} khỏi giỏ`}
          className="text-xs font-medium text-tenant-foreground/60 hover:text-rose-600 disabled:cursor-not-allowed disabled:opacity-50 flex items-center gap-1 transition-colors rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary max-sm:min-h-11 max-sm:min-w-11 max-sm:justify-center max-sm:gap-1.5 max-sm:px-2 max-sm:text-sm"
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span>Xóa</span>
        </button>
      </div>
    </div>
  );
}
