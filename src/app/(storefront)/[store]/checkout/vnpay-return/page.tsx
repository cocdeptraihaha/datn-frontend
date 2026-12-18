"use client";

import { useMemo, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { CheckCircle2, XCircle, Loader2, ArrowRight, Home } from "lucide-react";
import { useVnpayCallbackQuery, type VnpayCallbackResult } from "@/lib/queries";

function VNPayReturnContent() {
  const searchParams = useSearchParams();
  const params = useMemo(() => Object.fromEntries(searchParams.entries()), [searchParams]);
  const callbackQuery = useVnpayCallbackQuery(params);

  const loading = callbackQuery.isLoading;
  const result: VnpayCallbackResult | null = params.vnp_TxnRef
    ? callbackQuery.data ?? null
    : { success: false, message: "Không tìm thấy thông tin giao dịch VNPAY" };

  if (loading) {
    return (
      <div className="sf-canvas min-h-screen flex flex-col items-center justify-center p-6 max-sm:p-4 text-center">
        <Loader2 className="w-12 h-12 text-tenant-foreground animate-spin mb-4" />
        <h2 className="text-xl font-bold text-tenant-foreground">Đang xác thực kết quả thanh toán VNPAY...</h2>
        <p className="text-sm sf-muted mt-1 max-sm:text-sm">Vui lòng không đóng trình duyệt.</p>
      </div>
    );
  }

  const isSuccess = result?.success;
  const order = result?.order;

  return (
    <div className="sf-canvas min-h-screen flex flex-col items-center justify-center py-12 px-4 sm:px-6 max-sm:py-8">
      <div className="w-full max-w-xl bg-tenant-surface rounded-3xl border border-tenant-foreground/10 shadow-xl shadow-tenant-foreground/10 p-8 sm:p-12 max-sm:p-4 text-center">
        {isSuccess ? (
          <div className="w-20 h-20 bg-emerald-50 text-emerald-500 rounded-full flex items-center justify-center mx-auto mb-6 shadow-inner shadow-emerald-500/20">
            <CheckCircle2 className="w-10 h-10" />
          </div>
        ) : (
          <div className="w-20 h-20 bg-rose-50 text-rose-500 rounded-full flex items-center justify-center mx-auto mb-6 shadow-inner shadow-rose-500/20">
            <XCircle className="w-10 h-10" />
          </div>
        )}

        <h1 className="text-2xl sm:text-3xl font-extrabold text-tenant-foreground mb-2">
          {isSuccess ? "Thanh toán VNPAY thành công!" : "Thanh toán không thành công"}
        </h1>
        <p className="sf-muted text-sm mb-8 max-sm:text-base">{result?.message}</p>

        {order && (
          <div className="bg-tenant-background rounded-2xl p-6 max-sm:p-4 text-left mb-8 border border-tenant-foreground/10 space-y-3">
            <div className="flex justify-between items-center gap-3 border-b border-tenant-foreground/10 pb-3 max-sm:flex-col max-sm:items-start max-sm:gap-1">
              <span className="text-xs font-semibold sf-muted uppercase tracking-wider max-sm:text-sm">Mã đơn hàng</span>
              <span className="font-bold text-tenant-foreground break-all min-w-0 max-sm:text-base">{order.order_number}</span>
            </div>
            <div className="flex justify-between items-center gap-3 border-b border-tenant-foreground/10 pb-3 max-sm:flex-col max-sm:items-start max-sm:gap-1">
              <span className="text-xs font-semibold sf-muted uppercase tracking-wider max-sm:text-sm">Trạng thái thanh toán</span>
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
            <div className="flex justify-between items-center gap-3 max-sm:flex-col max-sm:items-start max-sm:gap-1">
              <span className="text-xs font-semibold sf-muted uppercase tracking-wider max-sm:text-sm">Tổng tiền</span>
              <span className="font-bold text-tenant-foreground max-sm:text-base">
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
            className="w-full sm:w-auto px-8 py-3.5 max-sm:min-h-14 bg-tenant-primary text-tenant-primary-foreground rounded-xl font-bold hover:bg-tenant-primary/90 transition-colors shadow-lg shadow-tenant-primary/25 flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary focus-visible:ring-offset-2 focus-visible:ring-offset-tenant-surface"
          >
            <Home className="w-5 h-5" />
            Về trang chủ
          </Link>
          {order?.order_number && (
            <Link
              href={`/checkout/success?order_number=${order.order_number}`}
              className="w-full sm:w-auto px-8 py-3.5 max-sm:min-h-12 bg-tenant-surface border border-tenant-foreground/10 text-tenant-foreground rounded-xl font-bold hover:bg-tenant-background transition-colors flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary focus-visible:ring-offset-2 focus-visible:ring-offset-tenant-surface"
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
        <div className="sf-canvas min-h-screen flex items-center justify-center">
          <Loader2 className="w-10 h-10 text-tenant-foreground animate-spin" />
        </div>
      }
    >
      <VNPayReturnContent />
    </Suspense>
  );
}
