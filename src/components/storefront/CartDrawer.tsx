"use client";

import { unwrapData } from "@/lib/apiEnvelope";
import Link from "next/link";
import { X, ShoppingBag, ArrowRight, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useCartQuery } from "@/features/cart/queries";
import { useStorefrontSuspension } from "./useStorefrontSuspension";
import { cartItemCount, cartSubtotal, formatCartPrice } from "@/features/storefront/cart/cart-math";
import { useCartLineActions } from "@/features/storefront/cart/use-cart-line-actions";
import { readCartErrorMessage } from "@/features/storefront/cart/cart-item";
import type { CartItemData } from "@/features/storefront/cart/cart-types";
import CartDrawerItem from "@/features/storefront/cart/CartDrawerItem";

export type { CartItemData };

interface CartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function CartDrawer({ isOpen, onClose }: CartDrawerProps) {
  const cartQuery = useCartQuery(isOpen);
  const { openForSales, suspended, notice } = useStorefrontSuspension();
  const cartBlocked = !openForSales || suspended;
  const { isUpdating, isSaving, changeQuantity, removeItem } = useCartLineActions({
    blocked: suspended,
    growthBlocked: cartBlocked,
    onBlocked: () => toast.error(notice?.message || "Cửa hàng đang tạm dừng nhận đơn."),
    onError: (scope, error) => {
      console.error(scope === "update" ? "Update item error" : "Remove item error", error);
      toast.error(
        scope === "update"
          ? readCartErrorMessage(error) || "Không thể cập nhật số lượng"
          : "Không thể xóa sản phẩm khỏi giỏ hàng",
      );
    },
  });

  const items: CartItemData[] = unwrapData<{ items?: CartItemData[] }>(cartQuery.data)?.items ?? [];
  const loading = isOpen && cartQuery.isLoading;

  const subtotal = cartSubtotal(items);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-hidden">
      <div
        onClick={onClose}
        className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm transition-opacity"
      />

      <div className="fixed inset-y-0 right-0 flex max-w-full pl-10">
        <div className="flex w-screen max-w-md flex-col bg-tenant-surface shadow-2xl">
          <div className="flex items-center justify-between gap-2 border-b border-tenant-foreground/10 p-4 sm:p-6">
            <div className="flex min-w-0 items-center gap-2 max-sm:gap-1.5">
              <ShoppingBag className="h-5 w-5 shrink-0 text-tenant-foreground" />
              <h2 className="min-w-0 text-lg font-bold text-tenant-foreground max-sm:text-base max-sm:leading-snug max-sm:break-words">Giỏ hàng của bạn</h2>
              <span className="shrink-0 rounded-full bg-tenant-background px-2.5 py-0.5 text-xs font-semibold text-tenant-foreground/70">
                {cartItemCount(items)}
              </span>
            </div>
            <button
              onClick={onClose}
              className="cursor-pointer rounded-full p-1.5 text-tenant-foreground/50 transition-colors hover:bg-tenant-background hover:text-tenant-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary max-sm:inline-flex max-sm:min-h-11 max-sm:min-w-11 max-sm:shrink-0 max-sm:items-center max-sm:justify-center max-sm:p-0"
              aria-label="Đóng giỏ hàng"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-6">
            {loading ? (
              <div className="flex h-full items-center justify-center">
                <Loader2 className="h-8 w-8 animate-spin text-tenant-foreground" />
              </div>
            ) : items.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center py-12 text-center">
                <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-tenant-background text-tenant-foreground/30">
                  <ShoppingBag className="h-8 w-8" />
                </div>
                <p className="font-semibold text-tenant-foreground">Giỏ hàng đang trống</p>
                <p className="mt-1 max-w-[200px] text-xs sf-muted max-sm:text-sm">
                  Khám phá các sản phẩm và thêm vào giỏ hàng nhé!
                </p>
              </div>
            ) : (
              items.map((item) => (
                <CartDrawerItem
                  key={item.id}
                  item={item}
                  pending={isUpdating(item.id) || item.id < 0}
                  saving={isSaving(item.id)}
                  cartBlocked={suspended}
                  growthBlocked={cartBlocked}
                  onDecrement={() => changeQuantity(item, -1)}
                  onIncrement={() => changeQuantity(item, 1)}
                  onRemove={() => removeItem(item.id)}
                />
              ))
            )}
          </div>

          {items.length > 0 && (
            <div className="space-y-4 border-t border-tenant-foreground/10 bg-tenant-background/70 p-4 sm:p-6 max-sm:space-y-3">
              <div className="flex items-center justify-between text-base font-medium text-tenant-foreground max-sm:flex-wrap max-sm:items-baseline max-sm:gap-x-3 max-sm:gap-y-1">
                <span>Tạm tính</span>
                <span className="text-lg font-bold text-tenant-foreground max-sm:whitespace-nowrap max-sm:shrink-0">
                  {formatCartPrice(subtotal)}
                </span>
              </div>
              <p className="text-[11px] sf-muted max-sm:text-sm">
                Phí vận chuyển và voucher sẽ được tính khi thanh toán.
              </p>

              {cartBlocked ? (
                <p role="status" className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900 max-sm:text-sm">
                  {notice?.message || "Cửa hàng đang tạm dừng nhận đơn; chưa thể thanh toán."}
                </p>
              ) : null}
              <div className="grid grid-cols-2 gap-3 max-sm:gap-2">
                <Link
                  href="/cart"
                  onClick={onClose}
                  className="w-full rounded-xl border border-tenant-foreground/10 bg-tenant-surface py-3 text-center text-sm font-semibold text-tenant-foreground transition-colors hover:bg-tenant-background focus:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary max-sm:inline-flex max-sm:min-h-12 max-sm:items-center max-sm:justify-center max-sm:px-2 max-sm:text-base"
                >
                  Xem giỏ hàng
                </Link>
                {cartBlocked || cartQuery.syncingQuantity ? (
                  <span
                    aria-disabled="true"
                    className="flex w-full cursor-not-allowed items-center justify-center gap-1.5 rounded-xl bg-tenant-foreground/10 py-3 text-center text-sm font-semibold text-tenant-foreground/50 max-sm:min-h-12 max-sm:px-2 max-sm:text-base"
                  >
                    {cartQuery.syncingQuantity && !cartBlocked ? "Đang cập nhật giỏ…" : "Thanh toán"}
                    <ArrowRight className="h-4 w-4" />
                  </span>
                ) : (
                  <Link
                    href="/checkout"
                    onClick={onClose}
                    className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-tenant-primary py-3 text-center text-sm font-semibold text-tenant-primary-foreground shadow-md shadow-tenant-primary/20 transition-colors hover:bg-tenant-primary/90 focus:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary focus-visible:ring-offset-2 focus-visible:ring-offset-tenant-surface max-sm:min-h-12 max-sm:px-2 max-sm:text-base"
                  >
                    Thanh toán
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
