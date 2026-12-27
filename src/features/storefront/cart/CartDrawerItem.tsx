"use client";

import { Loader2, Trash2 } from "lucide-react";
import ProductThumbnail from "@/components/storefront/ProductThumbnail";
import { formatCartPrice } from "./cart-math";
import { cartStockLimit, formatCartVariantOptions } from "./cart-item";
import type { CartItemData } from "./cart-types";
import CartQuantityControl from "./CartQuantityControl";

interface CartDrawerItemProps {
  item: CartItemData;
  pending: boolean;
  saving: boolean;
  cartBlocked: boolean;
  growthBlocked?: boolean;
  onDecrement: () => void;
  onIncrement: () => void;
  onRemove: () => void;
}

export default function CartDrawerItem({
  item,
  pending,
  saving,
  cartBlocked,
  growthBlocked = false,
  onDecrement,
  onIncrement,
  onRemove,
}: CartDrawerItemProps) {
  const stockLimit = cartStockLimit(item.variant?.stock_quantity);

  return (
    <div className="relative flex gap-4 rounded-2xl border border-tenant-foreground/10 bg-tenant-background/70 p-3 transition-colors max-sm:flex-wrap max-sm:items-start max-sm:gap-3">
      <ProductThumbnail
        url={item.variant?.product?.thumbnail?.media?.url ?? null}
        alt={item.variant?.product?.name || "Product"}
        width={80}
        height={80}
        className="h-18 w-18 shrink-0 rounded-xl border border-tenant-foreground/10 bg-tenant-surface object-cover sm:h-20 sm:w-20"
      />

      <div className="flex min-w-0 flex-1 flex-col justify-between max-sm:contents">
        <div className="min-w-0 max-sm:flex-1">
          <h4 className="line-clamp-1 text-sm font-semibold text-tenant-foreground max-sm:line-clamp-none max-sm:break-words max-sm:text-base">
            {item.variant?.product?.name}
          </h4>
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
            <p className="mt-0.5 text-xs sf-muted max-sm:mt-1 max-sm:text-sm max-sm:break-words">
              {formatCartVariantOptions(item.variant.options_summary)}
            </p>
          )}
          <div className="mt-1 text-sm font-bold text-tenant-foreground max-sm:mt-1.5 max-sm:text-base max-sm:whitespace-nowrap">
            {formatCartPrice(Number(item.variant?.price || 0))}
          </div>
        </div>

        <div className="mt-2 flex items-center justify-between max-sm:mt-0 max-sm:w-full max-sm:gap-2 max-sm:border-t max-sm:border-tenant-foreground/10 max-sm:pt-3">
          <div className="flex items-center gap-1.5 max-sm:gap-2">
            <CartQuantityControl
              variant="drawer"
              quantity={item.quantity}
              stockLimit={stockLimit}
              pending={pending}
              blocked={cartBlocked}
              growthBlocked={growthBlocked}
              onDecrement={onDecrement}
              onIncrement={onIncrement}
            />
            {pending ? (
              <Loader2
                className="h-3.5 w-3.5 animate-spin text-tenant-foreground/50"
                aria-label="Đang đồng bộ"
              />
            ) : null}
            <span aria-live="polite" className="sr-only">
              {saving ? "Đang đồng bộ số lượng" : ""}
            </span>
          </div>

          <button
            onClick={onRemove}
            disabled={pending || saving || cartBlocked}
            className="cursor-pointer rounded-lg p-1.5 text-tenant-foreground/50 transition-colors hover:text-rose-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 max-sm:inline-flex max-sm:min-h-11 max-sm:min-w-11 max-sm:items-center max-sm:justify-center max-sm:gap-1.5 max-sm:px-2 max-sm:py-0 max-sm:text-sm max-sm:font-medium"
            title="Xóa khỏi giỏ"
            aria-label={`Xóa ${item.variant?.product?.name || "sản phẩm"} khỏi giỏ`}
          >
            <Trash2 className="h-4 w-4" />
            <span className="hidden max-sm:inline">Xóa</span>
          </button>
        </div>
      </div>
    </div>
  );
}
