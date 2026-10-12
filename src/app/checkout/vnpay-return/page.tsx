"use client";

import { useEffect, useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { CheckCircle2, XCircle, Loader2, ArrowRight, Home } from "lucide-react";
import api from "@/lib/api";

function VNPayReturnContent() {
  const searchParams = useSearchParams();
  const [loading, setLoading] = useState(true);
  const [result, setResult] = useState<{
    success: boolean;
    message: string;
    order?: {
      order_number?: string;
      financial_status?: string;
      grand_total?: string | number;
    };
  } | null>(null);

  useEffect(() => {
    const params = Object.fromEntries(searchParams.entries());

    const load = async () => {
      if (!params.vnp_TxnRef) {
        setLoading(false);
        setResult({
          success: false,
          message: "Không tìm thấy thông tin giao dịch VNPAY",
        });
        return;
      }

      try {
        setLoading(true);
        const res = await api.get("/checkout/vnpay-callback", {
          params,
        });
        setResult(res.data);
      } catch (err: unknown) {
        setResult({
          success: false,
          message:
            (err as { response?: { data?: { message?: string } } }).response?.data?.message || "Xác thực giao dịch VNPAY không thành công",
          order: (err as { response?: { data?: { order?: { order_number?: string, financial_status?: string, grand_total?: string | number } } } }).response?.data?.order,
        });
      } finally {
        setLoading(false);
      }
    };

    load();
  }, [searchParams]);

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-gray-50 p-6 text-center">
        <Loader2 className="w-12 h-12 text-blue-600 animate-spin mb-4" />
        <h2 className="text-xl font-bold text-gray-800">Đang xác thực kết quả thanh toán VNPAY...</h2>
        <p className="text-sm text-gray-500 mt-1">Vui lòng không đóng trình duyệt.</p>
      </div>
    );
  }

  const isSuccess = result?.success;
  const order = result?.order;

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-gray-50/50 py-12 px-4 sm:px-6">
      <div className="w-full max-w-xl bg-white rounded-3xl border border-gray-100 shadow-xl p-8 sm:p-12 text-center">
        {isSuccess ? (
          <div className="w-20 h-20 bg-emerald-50 text-emerald-500 rounded-full flex items-center justify-center mx-auto mb-6 shadow-inner shadow-emerald-500/20">
            <CheckCircle2 className="w-10 h-10" />
          </div>
        ) : (
          <div className="w-20 h-20 bg-rose-50 text-rose-500 rounded-full flex items-center justify-center mx-auto mb-6 shadow-inner shadow-rose-500/20">
            <XCircle className="w-10 h-10" />
          </div>
        )}

        <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 mb-2">
          {isSuccess ? "Thanh toán VNPAY thành công!" : "Thanh toán không thành công"}
        </h1>
        <p className="text-gray-500 text-sm mb-8">{result?.message}</p>

        {order && (
          <div className="bg-gray-50 rounded-2xl p-6 text-left mb-8 border border-gray-100 space-y-3">
            <div className="flex justify-between items-center border-b border-gray-200 pb-3">
              <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Mã đơn hàng</span>
              <span className="font-bold text-gray-900">{order.order_number}</span>
            </div>
            <div className="flex justify-between items-center border-b border-gray-200 pb-3">
              <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Trạng thái thanh toán</span>
              <span
                className={`text-xs px-2.5 py-1 rounded-full font-bold ${
                  order.financial_status === "paid"
                    ? "bg-emerald-100 text-emerald-700"
                    : "bg-amber-100 text-amber-700"
                }`}
              >
                {order.financial_status === "paid" ? "Đã thanh toán" : "Chưa thanh toán"}
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Tổng tiền</span>
              <span className="font-bold text-blue-600">
                {new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(
                  Number(order.grand_total || 0)
                )}
              </span>
            </div>
          </div>
        )}

        <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
          <Link
            href="/"
            className="w-full sm:w-auto px-8 py-3.5 bg-blue-600 text-white rounded-xl font-bold hover:bg-blue-700 transition-colors shadow-lg shadow-blue-500/25 flex items-center justify-center gap-2"
          >
            <Home className="w-5 h-5" />
            Về trang chủ
          </Link>
          {order?.order_number && (
            <Link
              href={`/checkout/success?order_number=${order.order_number}`}
              className="w-full sm:w-auto px-8 py-3.5 bg-white border border-gray-200 text-gray-700 rounded-xl font-bold hover:bg-gray-50 transition-colors flex items-center justify-center gap-2"
            >
              Xem chi tiết đơn hàng
              <ArrowRight className="w-5 h-5" />
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}

export default function VNPayReturnPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-gray-50">
          <Loader2 className="w-10 h-10 text-blue-600 animate-spin" />
        </div>
      }
    >
      <VNPayReturnContent />
    </Suspense>
  );
}
