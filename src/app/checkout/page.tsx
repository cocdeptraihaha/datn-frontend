"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { ArrowLeft, CheckCircle2, ShoppingBag, ShieldCheck, CreditCard, Banknote, Loader2 } from "lucide-react";
import api from "@/lib/api";
import StoreHeader from "@/components/storefront/StoreHeader";
import { CartItemData } from "@/components/storefront/CartDrawer";

export default function CheckoutPage() {
  const router = useRouter();
  const [items, setItems] = useState<CartItemData[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // Form State
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [address, setAddress] = useState("");
  const [city, _setCity] = useState("Hà Nội");
  const [paymentMethod, setPaymentMethod] = useState("cod");
  const [notes, setNotes] = useState("");

  const [discountCode, setDiscountCode] = useState("");
  const [discountAmount, setDiscountAmount] = useState(0);
  const [discountError, setDiscountError] = useState("");

  useEffect(() => {
    const fetchCart = async () => {
      try {
        setLoading(true);
        const res = await api.get("/cart");
        setItems(res.data?.cart?.items || []);
      } catch (err) {
        console.error("Fetch checkout cart error", err);
      } finally {
        setLoading(false);
      }
    };
    fetchCart();
  }, []);

  const subtotal = items.reduce(
    (acc, item) => acc + Number(item.variant?.price || 0) * item.quantity,
    0
  );

  const shippingFee = 0; // Currently free shipping
  const total = subtotal - discountAmount + shippingFee;

  const handleApplyDiscount = () => {
    setDiscountError("");
    if (!discountCode.trim()) {
      setDiscountError("Vui lòng nhập mã giảm giá.");
      setDiscountAmount(0);
      return;
    }

    // Mock discount logic
    if (discountCode.toUpperCase() === "GIAM10K") {
      setDiscountAmount(10000);
    } else if (discountCode.toUpperCase() === "GIAM20K") {
      setDiscountAmount(20000);
    } else {
      setDiscountError("Mã giảm giá không hợp lệ hoặc đã hết hạn.");
      setDiscountAmount(0);
    }
  };

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!name.trim() || !phone.trim() || !address.trim()) {
      alert("Vui lòng điền đầy đủ họ tên, số điện thoại và địa chỉ nhận hàng.");
      return;
    }

    const sessionId = localStorage.getItem("cart_session_id") || "";

    try {
      setSubmitting(true);
      const res = await api.post("/checkout", {
        session_id: sessionId,
        customer_name: name,
        customer_phone: phone,
        customer_email: email || null,
        shipping_address: {
          address,
          city,
        },
        payment_method: paymentMethod,
        notes: notes || null,
      });

      const orderNumber = res.data?.order?.order_number;
      const paymentUrl = res.data?.payment_url;

      // Clear cart session id
      localStorage.removeItem("cart_session_id");

      if (paymentUrl) {
        window.location.href = paymentUrl;
      } else {
        router.push(`/checkout/success?order_number=${orderNumber}`);
      }
    } catch (err: unknown) {
      alert((err as { response?: { data?: { message?: string } } }).response?.data?.message || "Đặt hàng thất bại. Vui lòng thử lại.");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white">
        <Loader2 className="w-8 h-8 text-blue-600 animate-spin" />
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-gray-50 p-6 text-center">
        <ShoppingBag className="w-12 h-12 text-gray-400 mb-3" />
        <h2 className="text-xl font-bold text-gray-800">Giỏ hàng của bạn đang trống</h2>
        <p className="text-sm text-gray-500 mt-1 mb-6">Không có sản phẩm nào để tiến hành thanh toán.</p>
        <Link href="/" className="px-6 py-2.5 bg-blue-600 text-white rounded-xl font-medium hover:bg-blue-700">
          Về trang chủ mua sắm
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-gray-50/50">
      <StoreHeader />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex items-center gap-2 text-xs text-gray-500 mb-6">
          <Link href="/cart" className="hover:text-blue-600 flex items-center gap-1">
            <ArrowLeft className="w-3.5 h-3.5" /> Quay lại giỏ hàng
          </Link>
          <span>/</span>
          <span className="text-gray-900 font-medium">Thanh toán</span>
        </div>

        <form onSubmit={handleSubmitOrder} className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Shipping and Payment Info */}
          <div className="lg:col-span-7 space-y-6">
            {/* Customer Info Card */}
            <div className="bg-white rounded-3xl border border-gray-100 shadow-sm p-6 sm:p-8 space-y-4">
              <h2 className="text-lg font-bold text-gray-900">1. Thông tin giao hàng</h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-gray-700">
                    Họ và tên <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Nguyễn Văn A"
                    className="w-full px-4 py-2.5 text-sm bg-gray-50 rounded-xl border border-gray-200 focus:bg-white focus:border-blue-500 outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-gray-700">
                    Số điện thoại <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="0912345678"
                    className="w-full px-4 py-2.5 text-sm bg-gray-50 rounded-xl border border-gray-200 focus:bg-white focus:border-blue-500 outline-none"
                  />
                </div>

                <div className="sm:col-span-2 space-y-1.5">
                  <label className="text-xs font-semibold text-gray-700">Email (để nhận hóa đơn)</label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="example@gmail.com"
                    className="w-full px-4 py-2.5 text-sm bg-gray-50 rounded-xl border border-gray-200 focus:bg-white focus:border-blue-500 outline-none"
                  />
                </div>

                <div className="sm:col-span-2 space-y-1.5">
                  <label className="text-xs font-semibold text-gray-700">
                    Địa chỉ chi tiết <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Số nhà, tên đường, phường/xã..."
                    className="w-full px-4 py-2.5 text-sm bg-gray-50 rounded-xl border border-gray-200 focus:bg-white focus:border-blue-500 outline-none"
                  />
                </div>

                <div className="sm:col-span-2 space-y-1.5">
                  <label className="text-xs font-semibold text-gray-700">Ghi chú đơn hàng</label>
                  <textarea
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Giao hàng trong giờ hành chính..."
                    className="w-full px-4 py-2 text-sm bg-gray-50 rounded-xl border border-gray-200 focus:bg-white focus:border-blue-500 outline-none"
                  />
                </div>
              </div>
            </div>

            {/* Payment Method Card */}
            <div className="bg-white rounded-3xl border border-gray-100 shadow-sm p-6 sm:p-8 space-y-4">
              <h2 className="text-lg font-bold text-gray-900">2. Phương thức thanh toán</h2>

              <div className="space-y-3">
                <label
                  onClick={() => setPaymentMethod("cod")}
                  className={`flex items-center justify-between p-4 rounded-2xl border cursor-pointer transition-all ${
                    paymentMethod === "cod"
                      ? "border-blue-600 bg-blue-50/50 ring-2 ring-blue-100"
                      : "border-gray-200 hover:border-gray-300"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <Banknote className="w-5 h-5 text-blue-600" />
                    <div>
                      <p className="text-sm font-semibold text-gray-900">Thanh toán khi nhận hàng (COD)</p>
                      <p className="text-xs text-gray-500">Khách trả tiền mặt cho shipper khi nhận hàng</p>
                    </div>
                  </div>
                  <input
                    type="radio"
                    name="payment"
                    checked={paymentMethod === "cod"}
                    onChange={() => setPaymentMethod("cod")}
                    className="text-blue-600"
                  />
                </label>

                <label
                  onClick={() => setPaymentMethod("vnpay")}
                  className={`flex items-center justify-between p-4 rounded-2xl border cursor-pointer transition-all ${
                    paymentMethod === "vnpay"
                      ? "border-blue-600 bg-blue-50/50 ring-2 ring-blue-100"
                      : "border-gray-200 hover:border-gray-300"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-blue-600 text-white flex items-center justify-center font-bold text-xs tracking-tighter">
                      VNPAY
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-gray-900">Cổng thanh toán VNPAY (Thẻ ATM / QR / Visa)</p>
                      <p className="text-xs text-gray-500">Hỗ trợ ngân hàng NCB, Vietcombank, Techcombank, QR Pay</p>
                    </div>
                  </div>
                  <input
                    type="radio"
                    name="payment"
                    checked={paymentMethod === "vnpay"}
                    onChange={() => setPaymentMethod("vnpay")}
                    className="text-blue-600"
                  />
                </label>

                <label
                  onClick={() => setPaymentMethod("banking")}
                  className={`flex items-center justify-between p-4 rounded-2xl border cursor-pointer transition-all ${
                    paymentMethod === "banking"
                      ? "border-blue-600 bg-blue-50/50 ring-2 ring-blue-100"
                      : "border-gray-200 hover:border-gray-300"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <CreditCard className="w-5 h-5 text-indigo-600" />
                    <div>
                      <p className="text-sm font-semibold text-gray-900">Chuyển khoản VietQR</p>
                      <p className="text-xs text-gray-500">Quét mã QR chuyển khoản ngân hàng nhanh chóng</p>
                    </div>
                  </div>
                  <input
                    type="radio"
                    name="payment"
                    checked={paymentMethod === "banking"}
                    onChange={() => setPaymentMethod("banking")}
                    className="text-blue-600"
                  />
                </label>
              </div>
            </div>
          </div>

          {/* Order Summary & Submit */}
          <div className="lg:col-span-5 space-y-6">
            <div className="bg-white rounded-3xl border border-gray-100 shadow-sm p-6 sm:p-8 space-y-6 sticky top-24">
              <h2 className="text-lg font-bold text-gray-900">Đơn hàng ({items.length} mặt hàng)</h2>

              <div className="divide-y divide-gray-100 max-h-60 overflow-y-auto pr-1 space-y-3">
                {items.map((item) => (
                  <div key={item.id} className="pt-3 flex gap-3 items-center">
                    <div className="relative w-12 h-12 shrink-0">
                      <Image
                        src={
                          item.variant?.product?.thumbnail?.media?.file_url ||
                          "https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=100"
                        }
                        alt={item.variant?.product?.name || "Product"}
                        fill
                        className="rounded-xl object-cover bg-gray-50 border border-gray-100"
                      />
                    </div>
                    <div className="flex-1 min-w-0 text-xs">
                      <p className="font-semibold text-gray-900 truncate">{item.variant?.product?.name}</p>
                      <p className="text-gray-500">
                        SL: {item.quantity} x{" "}
                        {new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(
                          Number(item.variant?.price || 0)
                        )}
                      </p>
                    </div>
                    <div className="font-bold text-xs text-gray-900 shrink-0">
                      {new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(
                        Number(item.variant?.price || 0) * item.quantity
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <div className="space-y-3 text-sm divide-y divide-gray-100 pt-4 border-t border-gray-100">
                {/* Discount Code Section */}
                <div className="pt-2 pb-2">
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={discountCode}
                      onChange={(e) => setDiscountCode(e.target.value)}
                      placeholder="Nhập mã giảm giá..."
                      className="flex-1 px-4 py-2 text-sm bg-gray-50 rounded-xl border border-gray-200 focus:bg-white focus:border-[var(--tenant-primary,theme(colors.blue.500))] outline-none uppercase"
                    />
                    <button
                      type="button"
                      onClick={handleApplyDiscount}
                      className="px-4 py-2 bg-[var(--tenant-primary,theme(colors.blue.600))] text-white rounded-xl font-medium hover:opacity-90 transition-opacity whitespace-nowrap"
                    >
                      Áp dụng
                    </button>
                  </div>
                  {discountError && (
                    <p className="text-rose-500 text-xs mt-2">{discountError}</p>
                  )}
                  {discountAmount > 0 && (
                    <p className="text-emerald-600 text-xs mt-2">
                      Đã áp dụng mã giảm giá thành công!
                    </p>
                  )}
                </div>

                <div className="flex justify-between text-gray-600 pt-4">
                  <span>Tạm tính</span>
                  <span className="font-semibold text-gray-900">
                    {new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(subtotal)}
                  </span>
                </div>
                {discountAmount > 0 && (
                  <div className="flex justify-between text-gray-600 pt-3">
                    <span>Giảm giá</span>
                    <span className="text-rose-500 font-semibold">
                      -{new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(discountAmount)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between text-gray-600 pt-3">
                  <span>Vận chuyển</span>
                  <span className="text-emerald-600 font-semibold">Miễn phí</span>
                </div>
                <div className="flex justify-between text-base font-bold text-gray-900 pt-4">
                  <span>Tổng thanh toán</span>
                  <span className="text-2xl text-[var(--tenant-primary,theme(colors.blue.600))]">
                    {new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(total)}
                  </span>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-4 bg-[var(--tenant-primary,theme(colors.blue.600))] text-white font-bold rounded-2xl hover:opacity-90 transition-opacity shadow-lg flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {submitting ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  <>
                    <CheckCircle2 className="w-5 h-5" />
                    Hoàn tất đặt hàng
                  </>
                )}
              </button>

              <p className="text-[11px] text-center text-gray-400 flex items-center justify-center gap-1">
                <ShieldCheck className="w-4 h-4 text-emerald-500" />
                Bảo mật thông tin thanh toán 100%
              </p>
            </div>
          </div>
        </form>
      </main>
    </div>
  );
}
