"use client";

import { Loader2, RotateCcw, ShieldCheck, ShoppingBag, ShoppingCart, Truck } from "lucide-react";

interface ProductPurchaseButtonsProps {
  addingToCart: boolean;
  inStock: boolean;
  cartBlocked: boolean;
  blockedMessage?: string;
  onAddToCart: (buyNow?: boolean) => void;
}

export default function ProductPurchaseButtons({
  addingToCart,
  inStock,
  cartBlocked,
  blockedMessage,
  onAddToCart,
}: ProductPurchaseButtonsProps) {
  return (
    <div className="space-y-3 pt-4 border-t border-tenant-foreground/10 max-sm:pt-3">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-sm:gap-2.5">
        <button
          onClick={() => onAddToCart(false)}
          disabled={!inStock || addingToCart || cartBlocked}
          className="w-full py-4 px-6 bg-tenant-primary/10 text-tenant-foreground font-bold rounded-2xl hover:bg-tenant-primary/20 transition-colors flex items-center justify-center gap-2 disabled:cursor-not-allowed disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary focus-visible:ring-offset-2 focus-visible:ring-offset-tenant-surface max-sm:min-h-14 max-sm:px-4 max-sm:text-base max-sm:leading-snug"
        >
          {addingToCart ? (
            <Loader2 className="w-5 h-5 animate-spin" />
          ) : (
            <ShoppingCart className="w-5 h-5" />
          )}
          {addingToCart ? "Đang thêm..." : "Thêm vào giỏ"}
        </button>

        <button
          onClick={() => onAddToCart(true)}
          disabled={!inStock || addingToCart || cartBlocked}
          className="w-full py-4 px-6 bg-tenant-primary text-tenant-primary-foreground font-bold rounded-2xl hover:bg-tenant-primary/90 transition-colors shadow-lg shadow-tenant-primary/25 flex items-center justify-center gap-2 disabled:cursor-not-allowed disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary focus-visible:ring-offset-2 focus-visible:ring-offset-tenant-surface max-sm:min-h-14 max-sm:px-4 max-sm:text-base max-sm:leading-snug"
        >
          {addingToCart ? (
            <Loader2 className="w-5 h-5 animate-spin" />
          ) : (
            <ShoppingBag className="w-5 h-5" />
          )}
          {addingToCart ? "Đang xử lý..." : "Mua ngay"}
        </button>
      </div>

      {cartBlocked && inStock ? (
        <p role="status" className="text-sm text-tenant-foreground/70">{blockedMessage || "Cửa hàng tạm ngừng nhận đơn mới."}</p>
      ) : null}
      <div className="grid grid-cols-3 gap-2 pt-4 text-center text-[11px] sf-muted border-t border-tenant-foreground/10 max-sm:gap-1.5 max-sm:pt-3 max-sm:text-sm max-sm:leading-snug">
        <div className="flex flex-col items-center gap-1 max-sm:min-w-0 max-sm:break-words max-sm:gap-1.5">
          <Truck className="w-4 h-4 sf-muted max-sm:h-5 max-sm:w-5 max-sm:shrink-0" />
          <span>Giao toàn quốc</span>
        </div>
        <div className="flex flex-col items-center gap-1 max-sm:min-w-0 max-sm:break-words max-sm:gap-1.5">
          <RotateCcw className="w-4 h-4 sf-muted max-sm:h-5 max-sm:w-5 max-sm:shrink-0" />
          <span>Đổi trả 7 ngày</span>
        </div>
        <div className="flex flex-col items-center gap-1 max-sm:min-w-0 max-sm:break-words max-sm:gap-1.5">
          <ShieldCheck className="w-4 h-4 sf-muted max-sm:h-5 max-sm:w-5 max-sm:shrink-0" />
          <span>Chính hãng 100%</span>
        </div>
      </div>
    </div>
  );
}
