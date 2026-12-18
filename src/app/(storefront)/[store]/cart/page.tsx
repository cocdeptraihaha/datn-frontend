"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowLeft, ArrowRight, Trash2, Plus, Minus, ShoppingBag, ShoppingCart, Loader2 } from "lucide-react";
import StoreHeader from "@/components/storefront/StoreHeader";
import { unwrapData } from "@/lib/apiEnvelope";
import { CartItemData } from "@/components/storefront/CartDrawer";
import {
  useCartQuery,
  useRemoveCartItemMutation,
  useUpdateCartItemMutation,
} from "@/lib/queries";
import { useStorefrontSuspension } from "@/components/storefront/useStorefrontSuspension";

export default function CartPage() {
  const cartQuery = useCartQuery();
  const updateMutation = useUpdateCartItemMutation();
  const removeMutation = useRemoveCartItemMutation();
  const { openForSales, suspended } = useStorefrontSuspension();
  const cartBlocked = !openForSales || suspended;
  const [updatingId, setUpdatingId] = useState<number | null>(null);

  const items: CartItemData[] = unwrapData<{ items?: CartItemData[] }>(cartQuery.data)?.items ?? [];
  const loading = cartQuery.isLoading;

  const updateQuantity = async (itemId: number, newQty: number) => {
    if (newQty < 1) return;
    if (cartBlocked) {
      alert("Cửa hàng đang tạm dừng nhận đơn.");
      return;
    }
    setUpdatingId(itemId);
    try {
      await updateMutation.mutateAsync({ itemId, quantity: newQty });
    } catch (err: unknown) {
      alert((err as { response?: { data?: { message?: string } } }).response?.data?.message || "Không thể cập nhật số lượng");
    } finally {
      setUpdatingId(null);
    }
  };

  const removeItem = async (itemId: number) => {
    if (cartBlocked) {
      alert("Cửa hàng đang tạm dừng nhận đơn.");
      return;
    }
    setUpdatingId(itemId);
    try {
      await removeMutation.mutateAsync(itemId);
    } catch (err: unknown) {
      console.error("Remove item error", err);
      alert(
        (err as { response?: { data?: { message?: string } } }).response?.data?.message ||
          "Không thể xóa sản phẩm khỏi giỏ hàng",
      );
    } finally {
      setUpdatingId(null);
    }
  };

  const subtotal = items.reduce(
    (acc, item) => acc + Number(item.variant?.price || 0) * item.quantity,
    0
  );

  const totalCount = items.reduce((acc, i) => acc + i.quantity, 0);

  return (
    <div className="sf-canvas min-h-screen flex flex-col">
      <StoreHeader cartCount={totalCount} />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex items-center gap-2 text-xs sf-muted mb-6">
          <Link
            href="/"
            className="text-tenant-foreground hover:underline underline-offset-2 flex items-center gap-1 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary"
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
          <div className="bg-tenant-surface rounded-3xl border border-tenant-foreground/10 p-12 text-center max-w-lg mx-auto shadow-sm">
            <div className="w-20 h-20 bg-tenant-background text-tenant-foreground/30 rounded-full flex items-center justify-center mx-auto mb-4">
              <ShoppingCart className="w-10 h-10" />
            </div>
            <h3 className="text-lg font-bold text-tenant-foreground">Giỏ hàng của bạn đang trống</h3>
            <p className="text-xs sf-muted mt-1 mb-6">
              Bạn chưa có sản phẩm nào trong giỏ hàng. Hãy khám phá ngay các sản phẩm hot!
            </p>
            <Link
              href="/"
              className="inline-flex items-center gap-2 px-6 py-3 bg-tenant-primary text-tenant-primary-foreground font-semibold text-sm rounded-xl hover:bg-tenant-primary/90 transition-colors shadow-md shadow-tenant-primary/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary focus-visible:ring-offset-2 focus-visible:ring-offset-tenant-surface"
            >
              Xem danh sách sản phẩm
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Items Table / List */}
            <div className="lg:col-span-2 space-y-4">
              <div className="bg-tenant-surface rounded-3xl border border-tenant-foreground/10 shadow-sm overflow-hidden divide-y divide-tenant-foreground/10">
                {items.map((item) => {
                  const img =
                    item.variant?.product?.thumbnail?.media?.url ||
                    "https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=200";
                  const isUpdating = updatingId === item.id;

                  return (
                    <div key={item.id} className="p-4 sm:p-6 flex gap-4 sm:gap-6 items-center">
                      <div className="relative w-20 h-20 sm:w-24 sm:h-24 shrink-0">
                        <Image
                          src={img}
                          alt={item.variant?.product?.name || "Product"}
                          fill
                          className="rounded-2xl bg-tenant-background border border-tenant-foreground/10 object-cover"
                        />
                      </div>

                      <div className="flex-1 min-w-0">
                        <Link
                          href={`/products/${item.variant?.product?.slug || item.variant?.product?.id}`}
                          className="font-bold text-tenant-foreground hover:underline hover:underline-offset-2 text-sm sm:text-base line-clamp-1 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary"
                        >
                          {item.variant?.product?.name}
                        </Link>
                        {item.variant?.options_summary && (
                          <p className="text-xs sf-muted mt-1">
                            Phân loại:{" "}
                            {Object.entries(item.variant.options_summary)
                              .map(([k, v]) => `${k}: ${v}`)
                              .join(" / ")}
                          </p>
                        )}
                        <p className="text-xs sf-muted mt-0.5">SKU: {item.variant?.sku}</p>

                        <div className="text-sm font-extrabold text-tenant-foreground mt-2">
                          {new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(
                            Number(item.variant?.price || 0)
                          )}
                        </div>
                      </div>

                      {/* Quantity control */}
                      <div className="flex flex-col items-end gap-3">
                        <div className="flex items-center border border-tenant-foreground/10 rounded-xl overflow-hidden bg-tenant-surface">
                          <button
                            onClick={() => updateQuantity(item.id, item.quantity - 1)}
                            disabled={item.quantity <= 1 || isUpdating || cartBlocked}
                            className="p-2 text-tenant-foreground/60 hover:bg-tenant-background hover:text-tenant-foreground disabled:cursor-not-allowed disabled:opacity-30 focus:outline-none focus-visible:ring-1 focus-visible:ring-tenant-primary"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="w-9 text-center text-xs font-bold text-tenant-foreground">
                            {item.quantity}
                          </span>
                          <button
                            onClick={() => updateQuantity(item.id, item.quantity + 1)}
                            disabled={isUpdating || cartBlocked}
                            className="p-2 text-tenant-foreground/60 hover:bg-tenant-background hover:text-tenant-foreground disabled:cursor-not-allowed disabled:opacity-30 focus:outline-none focus-visible:ring-1 focus-visible:ring-tenant-primary"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <button
                          onClick={() => removeItem(item.id)}
                          disabled={isUpdating || cartBlocked}
                          className="text-xs font-medium text-tenant-foreground/60 hover:text-rose-600 disabled:cursor-not-allowed disabled:opacity-50 flex items-center gap-1 transition-colors rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Xóa</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Order Summary Card */}
            <div className="bg-tenant-surface rounded-3xl border border-tenant-foreground/10 shadow-sm p-6 sm:p-8 space-y-6 h-fit sticky top-24">
              <h3 className="font-bold text-lg text-tenant-foreground">Tóm tắt đơn hàng</h3>

              <div className="space-y-3 text-sm divide-y divide-tenant-foreground/10">
                <div className="flex justify-between sf-muted pt-2">
                  <span>Tổng tiền hàng</span>
                  <span className="font-semibold text-tenant-foreground">
                    {new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(subtotal)}
                  </span>
                </div>
                <div className="flex justify-between sf-muted pt-3">
                  <span>Phí vận chuyển</span>
                  <span className="text-emerald-600 font-semibold">Miễn phí</span>
                </div>
                <div className="flex justify-between text-base font-bold text-tenant-foreground pt-4">
                  <span>Tổng thanh toán</span>
                  <span className="text-xl text-tenant-foreground">
                    {new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(subtotal)}
                  </span>
                </div>
              </div>

              {cartBlocked ? (
                <p role="status" className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                  Cửa hàng đang tạm dừng nhận đơn; chưa thể thanh toán.
                </p>
              ) : null}

              {cartBlocked ? (
                <span
                  aria-disabled="true"
                  className="w-full py-4 bg-tenant-foreground/10 text-tenant-foreground/50 font-bold rounded-2xl flex items-center justify-center gap-2 cursor-not-allowed"
                >
                  Tạm dừng nhận đơn
                </span>
              ) : (
                <Link
                  href="/checkout"
                  className="w-full py-4 bg-tenant-primary text-tenant-primary-foreground font-bold rounded-2xl hover:bg-tenant-primary/90 transition-colors shadow-lg shadow-tenant-primary/25 flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary focus-visible:ring-offset-2 focus-visible:ring-offset-tenant-surface"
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
