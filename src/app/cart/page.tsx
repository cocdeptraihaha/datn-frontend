"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowLeft, ArrowRight, Trash2, Plus, Minus, ShoppingBag, ShoppingCart, Loader2 } from "lucide-react";
import api from "@/lib/api";
import StoreHeader from "@/components/storefront/StoreHeader";
import { CartItemData } from "@/components/storefront/CartDrawer";

export default function CartPage() {
  const [items, setItems] = useState<CartItemData[]>([]);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<number | null>(null);

  const fetchCart = async () => {
    try {
      setLoading(true);
      const res = await api.get("/cart");
      setItems(res.data?.cart?.items || []);
    } catch (err) {
      console.error("Fetch cart page error", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const load = async () => {
      await fetchCart();
    };
    load();
  }, []);

  const updateQuantity = async (itemId: number, newQty: number) => {
    if (newQty < 1) return;
    setUpdatingId(itemId);
    try {
      const res = await api.put(`/cart/items/${itemId}`, { quantity: newQty });
      setItems(res.data?.cart?.items || []);
    } catch (err: unknown) {
      alert((err as { response?: { data?: { message?: string } } }).response?.data?.message || "Không thể cập nhật số lượng");
    } finally {
      setUpdatingId(null);
    }
  };

  const removeItem = async (itemId: number) => {
    setUpdatingId(itemId);
    try {
      const res = await api.delete(`/cart/items/${itemId}`);
      setItems(res.data?.cart?.items || []);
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

  const totalCount = items.reduce((acc, i) => acc + i.quantity, 0);

  return (
    <div className="min-h-screen flex flex-col bg-gray-50/50">
      <StoreHeader cartCount={totalCount} />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex items-center gap-2 text-xs text-gray-500 mb-6">
          <Link href="/" className="hover:text-blue-600 flex items-center gap-1">
            <ArrowLeft className="w-3.5 h-3.5" /> Tiếp tục mua sắm
          </Link>
          <span>/</span>
          <span className="text-gray-900 font-medium">Giỏ hàng</span>
        </div>

        <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 mb-8 flex items-center gap-3">
          <ShoppingBag className="w-7 h-7 text-blue-600" />
          Giỏ hàng của bạn ({totalCount} sản phẩm)
        </h1>

        {loading ? (
          <div className="py-20 flex justify-center">
            <Loader2 className="w-8 h-8 text-blue-600 animate-spin" />
          </div>
        ) : items.length === 0 ? (
          <div className="bg-white rounded-3xl border border-gray-100 p-12 text-center max-w-lg mx-auto shadow-sm">
            <div className="w-20 h-20 bg-gray-50 text-gray-300 rounded-full flex items-center justify-center mx-auto mb-4">
              <ShoppingCart className="w-10 h-10" />
            </div>
            <h3 className="text-lg font-bold text-gray-800">Giỏ hàng của bạn đang trống</h3>
            <p className="text-xs text-gray-400 mt-1 mb-6">
              Bạn chưa có sản phẩm nào trong giỏ hàng. Hãy khám phá ngay các sản phẩm hot!
            </p>
            <Link
              href="/"
              className="inline-flex items-center gap-2 px-6 py-3 bg-blue-600 text-white font-semibold text-sm rounded-xl hover:bg-blue-700 transition-colors shadow-md shadow-blue-500/20"
            >
              Xem danh sách sản phẩm
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Items Table / List */}
            <div className="lg:col-span-2 space-y-4">
              <div className="bg-white rounded-3xl border border-gray-100 shadow-sm overflow-hidden divide-y divide-gray-100">
                {items.map((item) => {
                  const img =
                    item.variant?.product?.thumbnail?.media?.file_url ||
                    "https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=200";
                  const isUpdating = updatingId === item.id;

                  return (
                    <div key={item.id} className="p-4 sm:p-6 flex gap-4 sm:gap-6 items-center">
                      <div className="relative w-20 h-20 sm:w-24 sm:h-24 shrink-0">
                        <Image
                          src={img}
                          alt={item.variant?.product?.name || "Product"}
                          fill
                          className="rounded-2xl bg-gray-50 border border-gray-100 object-cover"
                        />
                      </div>

                      <div className="flex-1 min-w-0">
                        <Link
                          href={`/products/${item.variant?.product?.slug || item.variant?.product?.id}`}
                          className="font-bold text-gray-900 hover:text-blue-600 text-sm sm:text-base line-clamp-1"
                        >
                          {item.variant?.product?.name}
                        </Link>
                        {item.variant?.options_summary && (
                          <p className="text-xs text-gray-500 mt-1">
                            Phân loại:{" "}
                            {Object.entries(item.variant.options_summary)
                              .map(([k, v]) => `${k}: ${v}`)
                              .join(" / ")}
                          </p>
                        )}
                        <p className="text-xs text-gray-400 mt-0.5">SKU: {item.variant?.sku}</p>

                        <div className="text-sm font-extrabold text-gray-900 mt-2">
                          {new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(
                            Number(item.variant?.price || 0)
                          )}
                        </div>
                      </div>

                      {/* Quantity control */}
                      <div className="flex flex-col items-end gap-3">
                        <div className="flex items-center border border-gray-200 rounded-xl overflow-hidden bg-white">
                          <button
                            onClick={() => updateQuantity(item.id, item.quantity - 1)}
                            disabled={item.quantity <= 1 || isUpdating}
                            className="p-2 text-gray-500 hover:bg-gray-100 disabled:opacity-30"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="w-9 text-center text-xs font-bold text-gray-800">
                            {item.quantity}
                          </span>
                          <button
                            onClick={() => updateQuantity(item.id, item.quantity + 1)}
                            disabled={isUpdating}
                            className="p-2 text-gray-500 hover:bg-gray-100"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <button
                          onClick={() => removeItem(item.id)}
                          disabled={isUpdating}
                          className="text-xs font-medium text-gray-400 hover:text-rose-600 flex items-center gap-1 transition-colors"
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
            <div className="bg-white rounded-3xl border border-gray-100 shadow-sm p-6 sm:p-8 space-y-6 h-fit sticky top-24">
              <h3 className="font-bold text-lg text-gray-900">Tóm tắt đơn hàng</h3>

              <div className="space-y-3 text-sm divide-y divide-gray-100">
                <div className="flex justify-between text-gray-600 pt-2">
                  <span>Tổng tiền hàng</span>
                  <span className="font-semibold text-gray-900">
                    {new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(subtotal)}
                  </span>
                </div>
                <div className="flex justify-between text-gray-600 pt-3">
                  <span>Phí vận chuyển</span>
                  <span className="text-emerald-600 font-semibold">Miễn phí</span>
                </div>
                <div className="flex justify-between text-base font-bold text-gray-900 pt-4">
                  <span>Tổng thanh toán</span>
                  <span className="text-xl text-blue-600">
                    {new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(subtotal)}
                  </span>
                </div>
              </div>

              <Link
                href="/checkout"
                className="w-full py-4 bg-blue-600 text-white font-bold rounded-2xl hover:bg-blue-700 transition-colors shadow-lg shadow-blue-500/25 flex items-center justify-center gap-2"
              >
                Tiến hành thanh toán
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
