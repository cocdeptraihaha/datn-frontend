"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, ShoppingBag, ShoppingCart, Loader2 } from "lucide-react";
import StoreHeader from "@/components/storefront/StoreHeader";
import { unwrapData } from "@/lib/apiEnvelope";
import { useCartQuery } from "@/features/cart/queries";
import { useStorefrontSuspension } from "@/components/storefront/useStorefrontSuspension";
import {
  cartItemCount,
  cartSubtotal,
  formatCartPrice,
} from "@/features/storefront/cart/cart-math";
import { useCartLineActions } from "@/features/storefront/cart/use-cart-line-actions";
import { readCartErrorMessage } from "@/features/storefront/cart/cart-item";
import type { CartItemData } from "@/features/storefront/cart/cart-types";
import CartPageItem from "@/features/storefront/cart/CartPageItem";

export default function CartPage() {
  const cartQuery = useCartQuery();
  const { openForSales, suspended, notice } = useStorefrontSuspension();
  const cartBlocked = !openForSales || suspended;
  const [expandedSkus, setExpandedSkus] = useState<Record<number, boolean>>({});
  const { isUpdating, isSaving, changeQuantity, removeItem } = useCartLineActions({
    blocked: suspended,
    growthBlocked: cartBlocked,
    onBlocked: () => alert(notice?.message || "Cửa hàng đang tạm dừng nhận đơn."),
    onError: (scope, error) => {
      const message = readCartErrorMessage(error);
      if (scope === "remove") {
        console.error("Remove item error", error);
        alert(message || "Không thể xóa sản phẩm khỏi giỏ hàng");
        return;
      }
      alert(message || "Không thể cập nhật số lượng");
    },
  });

  const toggleSku = (itemId: number) => {
    setExpandedSkus((prev) => ({ ...prev, [itemId]: !prev[itemId] }));
  };

  const items: CartItemData[] = unwrapData<{ items?: CartItemData[] }>(cartQuery.data)?.items ?? [];
  const loading = cartQuery.isLoading;

  const subtotal = cartSubtotal(items);
  const totalCount = cartItemCount(items);

  return (
    <div className="sf-canvas min-h-screen flex flex-col">
      <StoreHeader cartCount={totalCount} />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex items-center gap-2 text-xs sf-muted mb-6 max-sm:text-sm">
          <Link
            href="/"
            className="text-tenant-foreground hover:underline underline-offset-2 flex items-center gap-1 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary max-sm:min-h-11 max-sm:gap-1.5"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Tiếp tục mua sắm
          </Link>
          <span>/</span>
          <span className="text-tenant-foreground font-medium">Giỏ hàng</span>
        </div>

        <h1 className="text-2xl sm:text-3xl font-extrabold text-tenant-foreground mb-8 flex items-center gap-3">
          <ShoppingBag className="w-7 h-7 text-tenant-foreground" />
          Giỏ hàng của bạn ({totalCount} sản phẩm)
        </h1>

        {loading ? (
          <div className="py-20 flex justify-center">
            <Loader2 className="w-8 h-8 text-tenant-foreground animate-spin" />
          </div>
        ) : items.length === 0 ? (
          <div className="bg-tenant-surface rounded-3xl border border-tenant-foreground/10 p-12 text-center max-w-lg mx-auto shadow-sm max-sm:p-6">
            <div className="w-20 h-20 bg-tenant-background text-tenant-foreground/30 rounded-full flex items-center justify-center mx-auto mb-4">
              <ShoppingCart className="w-10 h-10" />
            </div>
            <h3 className="text-lg font-bold text-tenant-foreground max-sm:break-words">Giỏ hàng của bạn đang trống</h3>
            <p className="text-xs sf-muted mt-1 mb-6 max-sm:text-sm">
              Bạn chưa có sản phẩm nào trong giỏ hàng. Hãy khám phá ngay các sản phẩm hot!
            </p>
            <Link
              href="/"
              className="inline-flex items-center gap-2 px-6 py-3 bg-tenant-primary text-tenant-primary-foreground font-semibold text-sm rounded-xl hover:bg-tenant-primary/90 transition-colors shadow-md shadow-tenant-primary/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary focus-visible:ring-offset-2 focus-visible:ring-offset-tenant-surface max-sm:min-h-12 max-sm:text-base"
            >
              Xem danh sách sản phẩm
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <div className="lg:col-span-2 space-y-4">
              <div className="bg-tenant-surface rounded-3xl border border-tenant-foreground/10 shadow-sm overflow-hidden divide-y divide-tenant-foreground/10">
                {items.map((item) => (
                  <CartPageItem
                    key={item.id}
                    item={item}
                    updating={isUpdating(item.id) || item.id < 0}
                    saving={isSaving(item.id)}
                    cartBlocked={suspended}
                    growthBlocked={cartBlocked}
                    skuExpanded={Boolean(expandedSkus[item.id])}
                    onToggleSku={() => toggleSku(item.id)}
                    onDecrement={() => changeQuantity(item, -1)}
                    onIncrement={() => changeQuantity(item, 1)}
                    onRemove={() => removeItem(item.id)}
                  />
                ))}
              </div>
            </div>

            <div className="bg-tenant-surface rounded-3xl border border-tenant-foreground/10 shadow-sm p-6 sm:p-8 space-y-6 h-fit sticky top-24 max-sm:p-5 max-sm:space-y-4">
              <h3 className="font-bold text-lg text-tenant-foreground">Tóm tắt đơn hàng</h3>

              <div className="space-y-3 text-sm divide-y divide-tenant-foreground/10">
                <div className="flex justify-between sf-muted pt-2 max-sm:flex-wrap max-sm:items-baseline max-sm:gap-x-3 max-sm:gap-y-1">
                  <span>Tổng tiền hàng</span>
                  <span className="font-semibold text-tenant-foreground max-sm:whitespace-nowrap max-sm:shrink-0">
                    {formatCartPrice(subtotal)}
                  </span>
                </div>
                <div className="flex justify-between sf-muted pt-3 max-sm:flex-wrap max-sm:items-baseline max-sm:gap-x-3 max-sm:gap-y-1">
                  <span>Phí vận chuyển</span>
                  <span className="text-emerald-600 font-semibold max-sm:whitespace-nowrap max-sm:shrink-0">Miễn phí</span>
                </div>
                <div className="flex justify-between text-base font-bold text-tenant-foreground pt-4 max-sm:flex-wrap max-sm:items-baseline max-sm:gap-x-3 max-sm:gap-y-1">
                  <span>Tổng thanh toán</span>
                  <span className="text-xl text-tenant-foreground max-sm:whitespace-nowrap max-sm:shrink-0">
                    {formatCartPrice(subtotal)}
                  </span>
                </div>
              </div>

              {cartBlocked ? (
                <p role="status" className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900 max-sm:text-sm">
                  {notice?.message || "Cửa hàng đang tạm dừng nhận đơn; chưa thể thanh toán."}
                </p>
              ) : null}

              {cartBlocked || cartQuery.syncingQuantity ? (
                <span
                  aria-disabled="true"
                  className="w-full py-4 bg-tenant-foreground/10 text-tenant-foreground/50 font-bold rounded-2xl flex items-center justify-center gap-2 cursor-not-allowed max-sm:min-h-14"
                >
                  {cartBlocked ? "Tạm dừng nhận đơn" : "Đang cập nhật giỏ…"}
                </span>
              ) : (
                <Link
                  href="/checkout"
                  className="w-full py-4 bg-tenant-primary text-tenant-primary-foreground font-bold rounded-2xl hover:bg-tenant-primary/90 transition-colors shadow-lg shadow-tenant-primary/25 flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary focus-visible:ring-offset-2 focus-visible:ring-offset-tenant-surface max-sm:min-h-14"
                >
                  Tiến hành thanh toán
                  <ArrowRight className="w-4 h-4" />
                </Link>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
