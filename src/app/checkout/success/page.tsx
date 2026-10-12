"use client";

import { useEffect, useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { CheckCircle2, Package, ArrowRight, Home, Loader2, Copy } from "lucide-react";
import api from "@/lib/api";

function SuccessContent() {
  const searchParams = useSearchParams();
  const orderNumber = searchParams.get("order_number");

  const [loading, setLoading] = useState(true);
  const [order, setOrder] = useState<unknown>(null);

  useEffect(() => {
    const load = async () => {
      if (!orderNumber) {
        setLoading(false);
        return;
      }
      try {
        setLoading(true);
        const res = await api.get(`/orders/${orderNumber}`);
        setOrder(res.data?.order);
      } catch (err) {
        console.error("Fetch order detail error", err);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [orderNumber]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <Loader2 className="w-10 h-10 text-blue-600 animate-spin" />
      </div>
    );
  }

  const orderData = order as {
    order_number?: string;
    grand_total?: string | number;
    customer_name?: string;
    customer_phone?: string;
    payment_method?: string;
    shipping_address?: {
      address?: string;
      city?: string;
    }
  } | null;

  if (!orderData) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-gray-50 text-center p-6">
        <Package className="w-16 h-16 text-gray-300 mb-4" />
        <h1 className="text-2xl font-bold text-gray-900 mb-2">Không tìm thấy đơn hàng</h1>
        <p className="text-gray-500 mb-8 max-w-md text-sm">
          Đơn hàng của bạn có thể đã hoàn tất nhưng chúng tôi không thể lấy chi tiết ngay lúc này.
        </p>
        <Link href="/" className="px-6 py-3 bg-blue-600 text-white rounded-xl font-semibold hover:bg-blue-700">
          Về trang chủ mua sắm
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-gray-50/50 py-12 px-4 sm:px-6">
      <div className="w-full max-w-2xl bg-white rounded-3xl border border-gray-100 shadow-xl p-8 sm:p-12 text-center">
        <div className="w-20 h-20 bg-emerald-50 text-emerald-500 rounded-full flex items-center justify-center mx-auto mb-6 shadow-inner shadow-emerald-500/20">
          <CheckCircle2 className="w-10 h-10" />
        </div>

        <h1 className="text-3xl font-extrabold text-gray-900 mb-2">Đặt hàng thành công!</h1>
        <p className="text-gray-500 text-sm mb-8">
          Cảm ơn bạn đã mua sắm. Đơn hàng của bạn đã được tiếp nhận và đang chờ xử lý.
        </p>

        <div className="bg-gray-50 rounded-2xl p-6 text-left mb-8 border border-gray-100">
          <div className="flex items-center justify-between border-b border-gray-200 pb-4 mb-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-gray-400">Mã đơn hàng</p>
              <div className="flex items-center gap-2 mt-1">
                <span className="font-bold text-gray-900 text-lg">{orderData.order_number}</span>
                <button
                  onClick={() => {
                    if (orderData.order_number) navigator.clipboard.writeText(orderData.order_number);
                    alert("Đã copy mã đơn hàng!");
                  }}
                  className="text-blue-600 hover:bg-blue-50 p-1.5 rounded-lg transition-colors"
                >
                  <Copy className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="text-right">
              <p className="text-xs font-semibold uppercase tracking-wider text-gray-400">Tổng tiền</p>
              <span className="font-bold text-blue-600 text-lg">
                {new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(Number(orderData.grand_total))}
              </span>
            </div>
          </div>

          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-gray-500 mb-1">Khách hàng</p>
                <p className="font-semibold text-gray-900">{orderData.customer_name}</p>
                <p className="text-gray-600">{orderData.customer_phone}</p>
              </div>
              <div>
                <p className="text-gray-500 mb-1">Phương thức thanh toán</p>
                <p className="font-semibold text-gray-900 uppercase">
                  {orderData.payment_method === 'cod' ? 'Thanh toán tiền mặt' : 'Chuyển khoản'}
                </p>
              </div>
            </div>
            <div>
              <p className="text-gray-500 mb-1 text-sm">Địa chỉ nhận hàng</p>
              <p className="font-medium text-gray-900 text-sm">
                {orderData.shipping_address?.address}, {orderData.shipping_address?.city}
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
          <Link
            href="/"
            className="w-full sm:w-auto px-8 py-3.5 bg-blue-600 text-white rounded-xl font-bold hover:bg-blue-700 transition-colors shadow-lg shadow-blue-500/25 flex items-center justify-center gap-2"
          >
            <Home className="w-5 h-5" />
            Về trang chủ
          </Link>
          <Link
            href="#"
            className="w-full sm:w-auto px-8 py-3.5 bg-white border border-gray-200 text-gray-700 rounded-xl font-bold hover:bg-gray-50 transition-colors flex items-center justify-center gap-2"
          >
            Theo dõi đơn hàng
            <ArrowRight className="w-5 h-5" />
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function CheckoutSuccessPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <Loader2 className="w-10 h-10 text-blue-600 animate-spin" />
      </div>
    }>
      <SuccessContent />
    </Suspense>
  );
}
