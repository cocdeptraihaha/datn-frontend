"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { X, Trash2, Plus, Minus, ShoppingBag, ArrowRight, Loader2 } from "lucide-react";
import api from "@/lib/api";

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
      thumbnail?: { media?: { file_url: string } } | null;
    };
  };
}

interface CartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onCartChange?: (itemsCount: number) => void;
}

const formatPrice = new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format;

export default function CartDrawer({ isOpen, onClose, onCartChange }: CartDrawerProps) {
  const [items, setItems] = useState<CartItemData[]>([]);
  const [loading, setLoading] = useState(false);
  const [updatingId, setUpdatingId] = useState<number | null>(null);

  const fetchCart = async () => {
    setLoading(true);
    try {
      const res = await api.get("/cart");
      const cartItems = res.data?.cart?.items || [];
      setItems(cartItems);
      const totalCount = cartItems.reduce((acc: number, item: CartItemData) => acc + item.quantity, 0);
      onCartChange?.(totalCount);
    } catch (err) {
      console.error("Fetch cart error", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      const load = async () => {
        await fetchCart();
      };
      load();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  const updateQuantity = async (itemId: number, newQty: number) => {
    if (newQty < 1) return;
    setUpdatingId(itemId);
    try {
      const res = await api.put(`/cart/items/${itemId}`, { quantity: newQty });
      const cartItems = res.data?.cart?.items || [];
      setItems(cartItems);
      const totalCount = cartItems.reduce((acc: number, item: CartItemData) => acc + item.quantity, 0);
      onCartChange?.(totalCount);
    } catch (err: unknown) {
      
      alert((err as {response?:{data?:{message?:string}}}).response?.data?.message || "Không thể cập nhật số lượng");
    } finally {
      setUpdatingId(null);
    }
  };

  const removeItem = async (itemId: number) => {
    setUpdatingId(itemId);
    try {
      const res = await api.delete(`/cart/items/${itemId}`);
      const cartItems = res.data?.cart?.items || [];
      setItems(cartItems);
      const totalCount = cartItems.reduce((acc: number, item: CartItemData) => acc + item.quantity, 0);
      onCartChange?.(totalCount);
    } catch (err) {
      console.error("Remove item error", err);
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
        className="absolute inset-0 bg-black/40 dark:bg-black/60 backdrop-blur-sm transition-opacity animate-in fade-in"
      />

      <div className="fixed inset-y-0 right-0 max-w-full flex pl-10">
        <div className="w-screen max-w-md bg-white dark:bg-gray-900 shadow-2xl flex flex-col animate-in slide-in-from-right duration-300">
          {/* Header */}
          <div className="p-4 sm:p-6 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShoppingBag className="w-5 h-5 text-tenant-primary dark:text-tenant-primary" />
              <h2 className="text-lg font-bold text-gray-900 dark:text-white">Giỏ hàng của bạn</h2>
              <span className="text-xs font-semibold bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 px-2.5 py-0.5 rounded-full">
                {items.reduce((acc, i) => acc + i.quantity, 0)}
              </span>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-full transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary"
              aria-label="Đóng giỏ hàng"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Cart Items List */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
            {loading ? (
              <div className="h-full flex items-center justify-center">
                <Loader2 className="w-8 h-8 text-tenant-primary animate-spin" />
              </div>
            ) : items.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center py-12">
                <div className="w-16 h-16 rounded-full bg-gray-50 dark:bg-gray-800/50 flex items-center justify-center text-gray-300 dark:text-gray-600 mb-4">
                  <ShoppingBag className="w-8 h-8" />
                </div>
                <p className="font-semibold text-gray-700 dark:text-gray-200">Giỏ hàng đang trống</p>
                <p className="text-xs text-gray-400 dark:text-gray-500 mt-1 max-w-[200px]">
                  Khám phá các sản phẩm và thêm vào giỏ hàng nhé!
                </p>
              </div>
            ) : (
              items.map((item) => {
                const img =
                  item.variant?.product?.thumbnail?.media?.file_url ||
                  "https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=200&auto=format&fit=crop&q=60";
                const isUpdating = updatingId === item.id;

                return (
                  <div
                    key={item.id}
                    className={`flex gap-4 p-3 bg-gray-50/50 dark:bg-gray-800/30 rounded-2xl border border-gray-100 dark:border-gray-800 relative group transition-opacity ${
                      isUpdating ? "opacity-60 pointer-events-none" : "opacity-100"
                    }`}
                  >
                    <Image
                      src={img}
                      alt={item.variant?.product?.name || "Product"}
                      width={80}
                      height={80}
                      className="w-18 h-18 sm:w-20 sm:h-20 object-cover rounded-xl bg-white dark:bg-gray-800 border border-gray-100 dark:border-gray-700 shrink-0"
                    />

                    <div className="flex-1 flex flex-col justify-between">
                      <div>
                        <h4 className="text-sm font-semibold text-gray-900 dark:text-white line-clamp-1">
                          {item.variant?.product?.name}
                        </h4>
                        {item.variant?.options_summary && (
                          <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                            {Object.entries(item.variant.options_summary)
                              .map(([k, v]) => `${k}: ${v}`)
                              .join(" / ")}
                          </p>
                        )}
                        <div className="text-sm font-bold text-gray-900 dark:text-white mt-1">
                          {formatPrice(Number(item.variant?.price || 0))}
                        </div>
                      </div>

                      {/* Quantity Selector */}
                      <div className="flex items-center justify-between mt-2">
                        <div className="flex items-center bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg overflow-hidden">
                          <button
                            onClick={() => updateQuantity(item.id, item.quantity - 1)}
                            disabled={item.quantity <= 1 || isUpdating}
                            className="p-1.5 text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800 disabled:opacity-30 transition-colors focus:outline-none focus-visible:ring-1 focus-visible:ring-tenant-primary"
                            aria-label="Giảm số lượng"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="w-8 text-center text-xs font-semibold text-gray-800 dark:text-gray-200">
                            {item.quantity}
                          </span>
                          <button
                            onClick={() => updateQuantity(item.id, item.quantity + 1)}
                            disabled={isUpdating}
                            className="p-1.5 text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors focus:outline-none focus-visible:ring-1 focus-visible:ring-tenant-primary"
                            aria-label="Tăng số lượng"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <button
                          onClick={() => removeItem(item.id)}
                          disabled={isUpdating}
                          className="text-gray-400 hover:text-rose-600 dark:hover:text-rose-500 p-1.5 rounded-lg transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
                          title="Xóa khỏi giỏ"
                        >
                          <Trash2 className="w-4 h-4" />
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
            <div className="p-4 sm:p-6 border-t border-gray-100 dark:border-gray-800 bg-gray-50/50 dark:bg-gray-900/50 space-y-4">
              <div className="flex items-center justify-between text-base font-medium text-gray-900 dark:text-white">
                <span>Tạm tính</span>
                <span className="font-bold text-lg text-tenant-primary dark:text-tenant-primary">
                  {formatPrice(subtotal)}
                </span>
              </div>
              <p className="text-[11px] text-gray-400 dark:text-gray-500">
                Phí vận chuyển và voucher sẽ được tính khi thanh toán.
              </p>

              <div className="grid grid-cols-2 gap-3">
                <Link
                  href="/cart"
                  onClick={onClose}
                  className="w-full py-3 text-center text-sm font-semibold text-gray-700 dark:text-gray-200 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary"
                >
                  Xem giỏ hàng
                </Link>
                <Link
                  href="/checkout"
                  onClick={onClose}
                  className="w-full py-3 text-center text-sm font-semibold text-white bg-tenant-primary rounded-xl hover:bg-tenant-primary/90 transition-colors flex items-center justify-center gap-1.5 shadow-md shadow-tenant-primary/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary ring-offset-2 dark:ring-offset-gray-900"
                >
                  Thanh toán
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
