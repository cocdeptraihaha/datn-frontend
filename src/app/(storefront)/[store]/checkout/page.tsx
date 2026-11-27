"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import Image from "next/image";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, CheckCircle2, ShoppingBag, ShieldCheck, Banknote, Loader2, Landmark } from "lucide-react";
import StoreHeader from "@/components/storefront/StoreHeader";
import AddressFields from "@/components/address/AddressFields";
import { CartItemData } from "@/components/storefront/CartDrawer";
import api from "@/lib/api";
import { unwrapData } from "@/lib/apiEnvelope";
import { useCartQuery, useCheckoutMutation } from "@/lib/queries";
import { emptyAddress, type AddressValue } from "@/lib/provinces";

const sepayPaymentTokenKey = (orderNumber: string) => `sepay_payment_token:${orderNumber}`;

function CheckoutContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  // Buy-now navigates here with ?buy_session=..., pointing at a throwaway cart
  // that contains only the selected item (the shopper's cart stays untouched).
  const buySession = searchParams.get("buy_session");

  const cartQuery = useCartQuery(true, buySession ?? undefined);
  const checkoutMutation = useCheckoutMutation();

  const items: CartItemData[] = unwrapData<{ items?: CartItemData[] }>(cartQuery.data)?.items ?? [];
  const loading = cartQuery.isLoading;
  const submitting = checkoutMutation.isPending;
  // Buy-now seeds the cart with a temporary row so this page paints at once;
  // the row turns real (positive id) when the add-to-cart request settles.
  const syncing = items.some((item) => item.id < 0);

  // Form State
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [shipAddress, setShipAddress] = useState<AddressValue>(emptyAddress());
  const [paymentMethod, setPaymentMethod] = useState("cod");
  const [notes, setNotes] = useState("");

  const sepayQuery = useQuery({
    queryKey: ["checkout", "sepay-bank-hub"],
    queryFn: async () => {
      const res = await api.get("/checkout/sepay-bank-hub");
      return (
        unwrapData<{ available?: boolean }>(res.data) ?? { available: false }
      );
    },
    staleTime: 5 * 60 * 1000,
  });
  const sepayAvailable = sepayQuery.data?.available === true;
  // Banking can only be selected while the bank hub reports it as available.
  const effectivePaymentMethod =
    sepayAvailable && paymentMethod === "banking" ? "banking" : "cod";

  const subtotal = items.reduce(
    (acc, item) => acc + Number(item.variant?.price || 0) * item.quantity,
    0
  );

  const shippingFee = 0; // Currently free shipping
  const total = subtotal + shippingFee;

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();

    // Wait for the buy-now cart to exist on the server (Enter can submit the
    // form even while the button below is disabled).
    if (syncing || submitting) return;

    if (
      !name.trim() ||
      !phone.trim() ||
      !shipAddress.street.trim() ||
      !shipAddress.provinceCode ||
      !shipAddress.wardCode
    ) {
      alert("Vui lòng điền họ tên, số điện thoại, địa chỉ, tỉnh/thành và phường/xã.");
      return;
    }

    const sessionId = buySession || localStorage.getItem("cart_session_id") || "";

    try {
      const res = await checkoutMutation.mutateAsync({
        session_id: sessionId,
        customer_name: name,
        customer_phone: phone,
        customer_email: email || null,
        shipping_address: {
          address: shipAddress.street,
          city: shipAddress.provinceName,
          ward: shipAddress.wardName,
          province_code: shipAddress.provinceCode,
          ward_code: shipAddress.wardCode,
        },
        payment_method: effectivePaymentMethod,
        notes: notes || null,
        buySession: buySession ?? undefined,
      });

      const orderNumber = (res as { data?: { order_number?: string } })?.data?.order_number;

      // Only the shopper's own cart session is cleared; a buy-now session is
      // deleted by the backend together with its cart.
      if (!buySession) {
        localStorage.removeItem("cart_session_id");
      }

      if (effectivePaymentMethod === "banking") {
        const bankHubToken = (
          res as { meta?: { bank_hub_payment_token?: string | null } }
        )?.meta?.bank_hub_payment_token;

        if (!orderNumber || !bankHubToken) {
          alert("Không thể khởi tạo thanh toán chuyển khoản. Vui lòng thử lại.");
          return;
        }

        // Keep the token out of the URL; the payment page reads it by order.
        sessionStorage.setItem(sepayPaymentTokenKey(orderNumber), bankHubToken);
        router.push(`/checkout/payment?order_number=${encodeURIComponent(orderNumber)}`);
        return;
      }

      router.push(`/checkout/success?order_number=${orderNumber}`);
    } catch (err: unknown) {
      alert((err as { response?: { data?: { message?: string } } }).response?.data?.message || "Đặt hàng thất bại. Vui lòng thử lại.");
    }
  };

  if (loading) {
    return (
      <div className="sf-canvas min-h-screen flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-tenant-primary animate-spin" />
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="sf-canvas min-h-screen flex flex-col items-center justify-center p-6 text-center">
        <ShoppingBag className="w-12 h-12 text-gray-400 mb-3" />
        <h2 className="text-xl font-bold text-tenant-foreground">Giỏ hàng của bạn đang trống</h2>
        <p className="text-sm text-gray-500 mt-1 mb-6">Không có sản phẩm nào để tiến hành thanh toán.</p>
        <Link href="/" className="px-6 py-2.5 bg-tenant-primary text-tenant-primary-foreground rounded-xl font-medium hover:bg-tenant-primary/90">
          Về trang chủ mua sắm
        </Link>
      </div>
    );
  }

  return (
    <div className="sf-canvas min-h-screen flex flex-col">
      <StoreHeader />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex items-center gap-2 text-xs text-gray-500 mb-6">
          <Link href="/cart" className="hover:text-tenant-primary flex items-center gap-1">
            <ArrowLeft className="w-3.5 h-3.5" /> Quay lại giỏ hàng
          </Link>
          <span>/</span>
          <span className="text-tenant-foreground font-medium">Thanh toán</span>
        </div>

        <form onSubmit={handleSubmitOrder} className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Shipping and Payment Info */}
          <div className="lg:col-span-7 space-y-6">
            {/* Customer Info Card */}
            <div className="bg-tenant-surface rounded-3xl border border-gray-100 shadow-sm p-6 sm:p-8 space-y-4">
              <h2 className="text-lg font-bold text-tenant-foreground">1. Thông tin giao hàng</h2>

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
                    className="w-full px-4 py-2.5 text-sm bg-gray-50 rounded-xl border border-gray-200 focus:bg-tenant-surface focus:border-tenant-primary outline-none"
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
                    className="w-full px-4 py-2.5 text-sm bg-gray-50 rounded-xl border border-gray-200 focus:bg-tenant-surface focus:border-tenant-primary outline-none"
                  />
                </div>

                <div className="sm:col-span-2 space-y-1.5">
                  <label className="text-xs font-semibold text-gray-700">Email (để nhận hóa đơn)</label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="example@gmail.com"
                    className="w-full px-4 py-2.5 text-sm bg-gray-50 rounded-xl border border-gray-200 focus:bg-tenant-surface focus:border-tenant-primary outline-none"
                  />
                </div>

                <div className="sm:col-span-2">
                  <AddressFields
                    value={shipAddress}
                    onChange={setShipAddress}
                    required
                    streetPlaceholder="Số nhà, tên đường..."
                  />
                </div>

                <div className="sm:col-span-2 space-y-1.5">
                  <label className="text-xs font-semibold text-gray-700">Ghi chú đơn hàng</label>
                  <textarea
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Giao hàng trong giờ hành chính..."
                    className="w-full px-4 py-2 text-sm bg-gray-50 rounded-xl border border-gray-200 focus:bg-tenant-surface focus:border-tenant-primary outline-none"
                  />
                </div>
              </div>
            </div>

            {/* Payment Method Card */}
            <div className="bg-tenant-surface rounded-3xl border border-gray-100 shadow-sm p-6 sm:p-8 space-y-4">
              <h2 className="text-lg font-bold text-tenant-foreground">2. Phương thức thanh toán</h2>

              <div className="space-y-3">
                <label
                  onClick={() => setPaymentMethod("cod")}
                  className={`flex items-center justify-between p-4 rounded-2xl border cursor-pointer transition-all ${
                    paymentMethod === "cod"
                      ? "border-tenant-primary bg-tenant-primary/5 ring-2 ring-tenant-primary/20"
                      : "border-gray-200 hover:border-gray-300"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <Banknote className="w-5 h-5 text-tenant-primary" />
                    <div>
                      <p className="text-sm font-semibold text-tenant-foreground">Thanh toán khi nhận hàng (COD)</p>
                      <p className="text-xs text-gray-500">Khách trả tiền mặt cho shipper khi nhận hàng</p>
                    </div>
                  </div>
                  <input
                    type="radio"
                    name="payment"
                    checked={paymentMethod === "cod"}
                    onChange={() => setPaymentMethod("cod")}
                    className="text-tenant-primary"
                  />
                </label>

                {sepayAvailable && (
                  <label
                    onClick={() => setPaymentMethod("banking")}
                    className={`flex items-center justify-between p-4 rounded-2xl border cursor-pointer transition-all ${
                      paymentMethod === "banking"
                        ? "border-tenant-primary bg-tenant-primary/5 ring-2 ring-tenant-primary/20"
                        : "border-gray-200 hover:border-gray-300"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-lg bg-tenant-primary text-tenant-primary-foreground flex items-center justify-center">
                        <Landmark className="w-4 h-4" />
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-tenant-foreground">Chuyển khoản ngân hàng (SePay)</p>
                        <p className="text-xs text-gray-500">Quét mã VietQR hoặc chuyển khoản đúng nội dung</p>
                      </div>
                    </div>
                    <input
                      type="radio"
                      name="payment"
                      checked={paymentMethod === "banking"}
                      onChange={() => setPaymentMethod("banking")}
                      className="text-tenant-primary"
                    />
                  </label>
                )}
              </div>
            </div>
          </div>

          {/* Order Summary & Submit */}
          <div className="lg:col-span-5 space-y-6">
            <div className="bg-tenant-surface rounded-3xl border border-gray-100 shadow-sm p-6 sm:p-8 space-y-6 sticky top-24">
              <div className="space-y-1">
                <h2 className="text-lg font-bold text-tenant-foreground">Đơn hàng ({items.length} mặt hàng)</h2>
                {syncing && (
                  <p className="flex items-center gap-1.5 text-xs text-gray-500" role="status">
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-tenant-primary" />
                    Đang cập nhật giá từ cửa hàng...
                  </p>
                )}
              </div>

              <div className="divide-y divide-gray-100 max-h-60 overflow-y-auto pr-1 space-y-3">
                {items.map((item) => (
                  <div key={item.id} className="pt-3 flex gap-3 items-center">
                    <div className="relative w-12 h-12 shrink-0">
                      <Image
                        src={
                          item.variant?.product?.thumbnail?.media?.url ||
                          "https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=100"
                        }
                        alt={item.variant?.product?.name || "Product"}
                        fill
                        className="rounded-xl object-cover bg-gray-50 border border-gray-100"
                      />
                    </div>
                    <div className="flex-1 min-w-0 text-xs">
                      <p className="font-semibold text-tenant-foreground truncate">{item.variant?.product?.name}</p>
                      <p className="text-gray-500">
                        SL: {item.quantity} x{" "}
                        {new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(
                          Number(item.variant?.price || 0)
                        )}
                      </p>
                    </div>
                    <div className="font-bold text-xs text-tenant-foreground shrink-0">
                      {new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(
                        Number(item.variant?.price || 0) * item.quantity
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <div className="space-y-3 text-sm divide-y divide-gray-100 pt-4 border-t border-gray-100">
                <div className="flex justify-between text-gray-600 pt-4">
                  <span>Tạm tính</span>
                  <span className="font-semibold text-tenant-foreground">
                    {new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(subtotal)}
                  </span>
                </div>
                <div className="flex justify-between text-gray-600 pt-3">
                  <span>Vận chuyển</span>
                  <span className="text-emerald-600 font-semibold">Miễn phí</span>
                </div>
                <div className="flex justify-between text-base font-bold text-tenant-foreground pt-4">
                  <span>Tổng thanh toán</span>
                  <span className="text-2xl text-tenant-primary">
                    {new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(total)}
                  </span>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting || syncing}
                className="w-full py-4 bg-tenant-primary text-tenant-primary-foreground font-bold rounded-2xl hover:opacity-90 transition-opacity shadow-lg flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {submitting || syncing ? (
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

export default function CheckoutPage() {
  return (
    <Suspense
      fallback={
        <div className="sf-canvas min-h-screen flex items-center justify-center">
          <Loader2 className="w-8 h-8 text-tenant-primary animate-spin" />
        </div>
      }
    >
      <CheckoutContent />
    </Suspense>
  );
}
