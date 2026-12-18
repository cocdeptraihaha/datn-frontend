"use client";

import { unwrapData } from "@/lib/apiEnvelope";
import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { X, Trash2, Plus, Minus, ShoppingBag, ArrowRight, Loader2 } from "lucide-react";
import { toast } from "sonner";
import {
  useCartQuery,
  useRemoveCartItemMutation,
  useUpdateCartItemMutation,
} from "@/lib/queries";
import { useStorefrontSuspension } from "./useStorefrontSuspension";

export interface CartItemData {
  id: number;
  variant_id: number;
  quantity: number;
  variant: {
    id: number;
    sku: string;
    price: string | number;
    stock_quantity: number;
    options_summary?: Record<string, string> | null;
    product: {
      id: number;
      name: string;
      slug: string;
      thumbnail?: { media?: { url: string } } | null;
    };
  };
}

interface CartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
}

const formatPrice = new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format;

export default function CartDrawer({ isOpen, onClose }: CartDrawerProps) {
  const cartQuery = useCartQuery(isOpen);
  const updateMutation = useUpdateCartItemMutation();
  const removeMutation = useRemoveCartItemMutation();
  const { openForSales, suspended } = useStorefrontSuspension();
  const cartBlocked = !openForSales || suspended;
  const [updatingId, setUpdatingId] = useState<number | null>(null);

  const items: CartItemData[] = unwrapData<{ items?: CartItemData[] }>(cartQuery.data)?.items ?? [];
  const loading = isOpen && cartQuery.isLoading;

  const updateQuantity = async (itemId: number, newQty: number) => {
    if (newQty < 1) return;
    if (cartBlocked) {
      toast.error("Cửa hàng đang tạm dừng nhận đơn.");
      return;
    }
    setUpdatingId(itemId);
    try {
      await updateMutation.mutateAsync({ itemId, quantity: newQty });
    } catch (err: unknown) {
      console.error("Update item error", err);
      toast.error(
        (err as { response?: { data?: { message?: string } } }).response?.data?.message ||
          "Không thể cập nhật số lượng",
      );
    } finally {
      setUpdatingId(null);
    }
  };

  const removeItem = async (itemId: number) => {
    if (cartBlocked) {
      toast.error("Cửa hàng đang tạm dừng nhận đơn.");
      return;
    }
    setUpdatingId(itemId);
    try {
      await removeMutation.mutateAsync(itemId);
    } catch (err) {
      console.error("Remove item error", err);
      toast.error("Không thể xóa sản phẩm khỏi giỏ hàng");
    } finally {
      setUpdatingId(null);
    }
  };

  const subtotal = items.reduce(
    (acc, item) => acc + Number(item.variant?.price || 0) * item.quantity,
    0
  );

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-hidden">
      {/* Backdrop */}
      <div
        onClick={onClose}
        className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm transition-opacity"
      />

      <div className="fixed inset-y-0 right-0 flex max-w-full pl-10">
        <div className="flex w-screen max-w-md flex-col bg-tenant-surface shadow-2xl">
          {/* Header */}
          <div className="flex items-center justify-between gap-2 border-b border-tenant-foreground/10 p-4 sm:p-6">
            <div className="flex min-w-0 items-center gap-2 max-sm:gap-1.5">
              <ShoppingBag className="h-5 w-5 shrink-0 text-tenant-foreground" />
              <h2 className="min-w-0 text-lg font-bold text-tenant-foreground max-sm:text-base max-sm:leading-snug max-sm:break-words">Giỏ hàng của bạn</h2>
              <span className="shrink-0 rounded-full bg-tenant-background px-2.5 py-0.5 text-xs font-semibold text-tenant-foreground/70">
                {items.reduce((acc, i) => acc + i.quantity, 0)}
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

          {/* Cart Items List */}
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
              items.map((item) => {
                const img =
                  item.variant?.product?.thumbnail?.media?.url ||
                  "https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=200&auto=format&fit=crop&q=60";
                // Negative ids are optimistic rows until the server confirms them.
                const isPending = updatingId === item.id || item.id < 0;

                return (
                  <div
                    key={item.id}
                    className="relative flex gap-4 rounded-2xl border border-tenant-foreground/10 bg-tenant-background/70 p-3 transition-colors max-sm:flex-wrap max-sm:items-start max-sm:gap-3"
                  >
                    <Image
                      src={img}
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
                        {item.variant?.options_summary && (
                          <p className="mt-0.5 text-xs sf-muted max-sm:mt-1 max-sm:text-sm max-sm:break-words">
                            {Object.entries(item.variant.options_summary)
                              .map(([k, v]) => `${k}: ${v}`)
                              .join(" / ")}
                          </p>
                        )}
                        <div className="mt-1 text-sm font-bold text-tenant-foreground max-sm:mt-1.5 max-sm:text-base max-sm:whitespace-nowrap">
                          {formatPrice(Number(item.variant?.price || 0))}
                        </div>
                      </div>

                      {/* Quantity Selector */}
                      <div className="mt-2 flex items-center justify-between max-sm:mt-0 max-sm:w-full max-sm:gap-2 max-sm:border-t max-sm:border-tenant-foreground/10 max-sm:pt-3">
                        <div className="flex items-center gap-1.5 max-sm:gap-2">
                          <div className="flex items-center overflow-hidden rounded-lg border border-tenant-foreground/10 bg-tenant-surface">
                            <button
                              onClick={() => updateQuantity(item.id, item.quantity - 1)}
                              disabled={item.quantity <= 1 || isPending || cartBlocked}
                              className="cursor-pointer p-1.5 text-tenant-foreground/60 transition-colors hover:bg-tenant-background disabled:cursor-not-allowed disabled:opacity-30 focus:outline-none focus-visible:ring-1 focus-visible:ring-tenant-primary max-sm:inline-flex max-sm:min-h-11 max-sm:min-w-11 max-sm:items-center max-sm:justify-center max-sm:p-0"
                              aria-label="Giảm số lượng"
                            >
                              <Minus className="h-3.5 w-3.5" />
                            </button>
                            <span className="w-8 text-center text-xs font-semibold text-tenant-foreground max-sm:w-10 max-sm:text-base">
                              {item.quantity}
                            </span>
                            <button
                              onClick={() => updateQuantity(item.id, item.quantity + 1)}
                              disabled={isPending || cartBlocked}
                              className="cursor-pointer p-1.5 text-tenant-foreground/60 transition-colors hover:bg-tenant-background disabled:cursor-not-allowed focus:outline-none focus-visible:ring-1 focus-visible:ring-tenant-primary max-sm:inline-flex max-sm:min-h-11 max-sm:min-w-11 max-sm:items-center max-sm:justify-center max-sm:p-0"
                              aria-label="Tăng số lượng"
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                          </div>
                          {isPending ? (
                            <Loader2
                              className="h-3.5 w-3.5 animate-spin text-tenant-foreground/50"
                              aria-label="Đang đồng bộ"
                            />
                          ) : null}
                        </div>

                        <button
                          onClick={() => removeItem(item.id)}
                          disabled={isPending || cartBlocked}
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
              })
            )}
          </div>

          {/* Footer & Checkout button */}
          {items.length > 0 && (
            <div className="space-y-4 border-t border-tenant-foreground/10 bg-tenant-background/70 p-4 sm:p-6 max-sm:space-y-3">
              <div className="flex items-center justify-between text-base font-medium text-tenant-foreground max-sm:flex-wrap max-sm:items-baseline max-sm:gap-x-3 max-sm:gap-y-1">
                <span>Tạm tính</span>
                <span className="text-lg font-bold text-tenant-foreground max-sm:whitespace-nowrap max-sm:shrink-0">
                  {formatPrice(subtotal)}
                </span>
              </div>
              <p className="text-[11px] sf-muted max-sm:text-sm">
                Phí vận chuyển và voucher sẽ được tính khi thanh toán.
              </p>

              {cartBlocked ? (
                <p role="status" className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900 max-sm:text-sm">
                  Cửa hàng đang tạm dừng nhận đơn; chưa thể thanh toán.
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
                {cartBlocked ? (
                  <span
                    aria-disabled="true"
                    className="flex w-full cursor-not-allowed items-center justify-center gap-1.5 rounded-xl bg-tenant-foreground/10 py-3 text-center text-sm font-semibold text-tenant-foreground/50 max-sm:min-h-12 max-sm:px-2 max-sm:text-base"
                  >
                    Thanh toán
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
