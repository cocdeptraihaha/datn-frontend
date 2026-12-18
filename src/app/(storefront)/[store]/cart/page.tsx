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
  const [expandedSkus, setExpandedSkus] = useState<Record<number, boolean>>({});

  const toggleSku = (itemId: number) => {
    setExpandedSkus((prev) => ({ ...prev, [itemId]: !prev[itemId] }));
  };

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
            {/* Items Table / List */}
            <div className="lg:col-span-2 space-y-4">
              <div className="bg-tenant-surface rounded-3xl border border-tenant-foreground/10 shadow-sm overflow-hidden divide-y divide-tenant-foreground/10">
                {items.map((item) => {
                  const img =
                    item.variant?.product?.thumbnail?.media?.url ||
                    "https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=200";
                  const isUpdating = updatingId === item.id;
                  const sku = item.variant?.sku ?? "";
                  const isLongSku = sku.length > 18;
                  const skuExpanded = Boolean(expandedSkus[item.id]);

                  return (
                    <div
                      key={item.id}
                      className="p-4 sm:p-6 flex gap-4 sm:gap-6 items-center max-sm:flex-wrap max-sm:items-start max-sm:gap-3"
                    >
                      <div className="relative w-20 h-20 sm:w-24 sm:h-24 shrink-0 max-sm:w-18 max-sm:h-18">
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
                          className="font-bold text-tenant-foreground hover:underline hover:underline-offset-2 text-sm sm:text-base line-clamp-1 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary max-sm:block max-sm:min-h-11 max-sm:break-words max-sm:text-base max-sm:line-clamp-none"
                        >
                          {item.variant?.product?.name}
                        </Link>
                        {item.variant?.options_summary && (
                          <p className="text-xs sf-muted mt-1 max-sm:text-sm max-sm:break-words">
                            Phân loại:{" "}
                            {Object.entries(item.variant.options_summary)
                              .map(([k, v]) => `${k}: ${v}`)
                              .join(" / ")}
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
                            onClick={() => toggleSku(item.id)}
                            aria-expanded={skuExpanded}
                            aria-controls={`cart-page-sku-${item.id}`}
                            className="mt-1 hidden min-h-11 min-w-11 items-center text-sm font-medium text-tenant-foreground underline underline-offset-2 rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary max-sm:inline-flex"
                          >
                            {skuExpanded ? "Thu gọn SKU" : "Xem SKU đầy đủ"}
                          </button>
                        ) : null}

                        <div className="text-sm font-extrabold text-tenant-foreground mt-2 max-sm:text-base max-sm:whitespace-nowrap">
                          {new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(
                            Number(item.variant?.price || 0)
                          )}
                        </div>
                      </div>

                      {/* Quantity control */}
                      <div className="flex flex-col items-end gap-3 max-sm:w-full max-sm:flex-row max-sm:items-center max-sm:justify-between max-sm:gap-2 max-sm:border-t max-sm:border-tenant-foreground/10 max-sm:pt-3">
                        <div className="flex items-center border border-tenant-foreground/10 rounded-xl overflow-hidden bg-tenant-surface">
                          <button
                            onClick={() => updateQuantity(item.id, item.quantity - 1)}
                            disabled={item.quantity <= 1 || isUpdating || cartBlocked}
                            aria-label="Giảm số lượng"
                            className="p-2 text-tenant-foreground/60 hover:bg-tenant-background hover:text-tenant-foreground disabled:cursor-not-allowed disabled:opacity-30 focus:outline-none focus-visible:ring-1 focus-visible:ring-tenant-primary max-sm:inline-flex max-sm:min-h-11 max-sm:min-w-11 max-sm:items-center max-sm:justify-center max-sm:p-0"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="w-9 text-center text-xs font-bold text-tenant-foreground max-sm:w-10 max-sm:text-base">
                            {item.quantity}
                          </span>
                          <button
                            onClick={() => updateQuantity(item.id, item.quantity + 1)}
                            disabled={isUpdating || cartBlocked}
                            aria-label="Tăng số lượng"
                            className="p-2 text-tenant-foreground/60 hover:bg-tenant-background hover:text-tenant-foreground disabled:cursor-not-allowed disabled:opacity-30 focus:outline-none focus-visible:ring-1 focus-visible:ring-tenant-primary max-sm:inline-flex max-sm:min-h-11 max-sm:min-w-11 max-sm:items-center max-sm:justify-center max-sm:p-0"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <button
                          onClick={() => removeItem(item.id)}
                          disabled={isUpdating || cartBlocked}
                          aria-label={`Xóa ${item.variant?.product?.name || "sản phẩm"} khỏi giỏ`}
                          className="text-xs font-medium text-tenant-foreground/60 hover:text-rose-600 disabled:cursor-not-allowed disabled:opacity-50 flex items-center gap-1 transition-colors rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary max-sm:min-h-11 max-sm:min-w-11 max-sm:justify-center max-sm:gap-1.5 max-sm:px-2 max-sm:text-sm"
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
            <div className="bg-tenant-surface rounded-3xl border border-tenant-foreground/10 shadow-sm p-6 sm:p-8 space-y-6 h-fit sticky top-24 max-sm:p-5 max-sm:space-y-4">
              <h3 className="font-bold text-lg text-tenant-foreground">Tóm tắt đơn hàng</h3>

              <div className="space-y-3 text-sm divide-y divide-tenant-foreground/10">
                <div className="flex justify-between sf-muted pt-2 max-sm:flex-wrap max-sm:items-baseline max-sm:gap-x-3 max-sm:gap-y-1">
                  <span>Tổng tiền hàng</span>
                  <span className="font-semibold text-tenant-foreground max-sm:whitespace-nowrap max-sm:shrink-0">
                    {new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(subtotal)}
                  </span>
                </div>
                <div className="flex justify-between sf-muted pt-3 max-sm:flex-wrap max-sm:items-baseline max-sm:gap-x-3 max-sm:gap-y-1">
                  <span>Phí vận chuyển</span>
                  <span className="text-emerald-600 font-semibold max-sm:whitespace-nowrap max-sm:shrink-0">Miễn phí</span>
                </div>
                <div className="flex justify-between text-base font-bold text-tenant-foreground pt-4 max-sm:flex-wrap max-sm:items-baseline max-sm:gap-x-3 max-sm:gap-y-1">
                  <span>Tổng thanh toán</span>
                  <span className="text-xl text-tenant-foreground max-sm:whitespace-nowrap max-sm:shrink-0">
                    {new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(subtotal)}
                  </span>
                </div>
              </div>

              {cartBlocked ? (
                <p role="status" className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900 max-sm:text-sm">
                  Cửa hàng đang tạm dừng nhận đơn; chưa thể thanh toán.
                </p>
              ) : null}

              {cartBlocked ? (
                <span
                  aria-disabled="true"
                  className="w-full py-4 bg-tenant-foreground/10 text-tenant-foreground/50 font-bold rounded-2xl flex items-center justify-center gap-2 cursor-not-allowed max-sm:min-h-14"
                >
                  Tạm dừng nhận đơn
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
