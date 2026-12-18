"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { CheckCircle2, Package, ArrowRight, Home, Loader2, Copy } from "lucide-react";
import { unwrapData } from "@/lib/apiEnvelope";
import { useOrderQuery } from "@/lib/queries";

function SuccessContent() {
  const searchParams = useSearchParams();
  const orderNumber = searchParams.get("order_number");
  const orderQuery = useOrderQuery(orderNumber);
  const loading = orderQuery.isLoading;
  const order = unwrapData<{ order_number: string } | null>(orderQuery.data) ?? null;

  if (loading) {
    return (
      <div className="sf-canvas min-h-screen flex items-center justify-center">
        <Loader2 className="w-10 h-10 text-tenant-foreground animate-spin" />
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
      <div className="sf-canvas min-h-screen flex flex-col items-center justify-center text-center p-6">
        <Package className="w-16 h-16 text-tenant-foreground/30 mb-4" />
        <h1 className="text-2xl font-bold text-tenant-foreground mb-2">Không tìm thấy đơn hàng</h1>
        <p className="sf-muted mb-8 max-w-md text-sm">
          Đơn hàng của bạn có thể đã hoàn tất nhưng chúng tôi không thể lấy chi tiết ngay lúc này.
        </p>
        <Link href="/" className="px-6 py-3 bg-tenant-primary text-tenant-primary-foreground rounded-xl font-semibold hover:bg-tenant-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary focus-visible:ring-offset-2 focus-visible:ring-offset-tenant-background">
          Về trang chủ mua sắm
        </Link>
      </div>
    );
  }

  return (
    <div className="sf-canvas min-h-screen flex flex-col items-center justify-center py-12 px-4 sm:px-6">
      <div className="w-full max-w-2xl bg-tenant-surface rounded-3xl border border-tenant-foreground/10 shadow-xl shadow-tenant-foreground/10 p-8 sm:p-12 text-center">
        <div className="w-20 h-20 bg-emerald-50 text-emerald-500 rounded-full flex items-center justify-center mx-auto mb-6 shadow-inner shadow-emerald-500/20">
          <CheckCircle2 className="w-10 h-10" />
        </div>

        <h1 className="text-3xl font-extrabold text-tenant-foreground mb-2">Đặt hàng thành công!</h1>
        <p className="sf-muted text-sm mb-8">
          Cảm ơn bạn đã mua sắm. Đơn hàng của bạn đã được tiếp nhận và đang chờ xử lý.
        </p>

        <div className="bg-tenant-background rounded-2xl p-6 text-left mb-8 border border-tenant-foreground/10">
          <div className="flex items-center justify-between border-b border-tenant-foreground/10 pb-4 mb-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider sf-muted">Mã đơn hàng</p>
              <div className="flex items-center gap-2 mt-1">
                <span className="font-bold text-tenant-foreground text-lg">{orderData.order_number}</span>
                <button
                  onClick={() => {
                    if (orderData.order_number) navigator.clipboard.writeText(orderData.order_number);
                    alert("Đã copy mã đơn hàng!");
                  }}
                  className="text-tenant-foreground/60 hover:bg-tenant-surface hover:text-tenant-foreground p-1.5 rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary focus-visible:ring-offset-2 focus-visible:ring-offset-tenant-background"
                >
                  <Copy className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="text-right">
              <p className="text-xs font-semibold uppercase tracking-wider sf-muted">Tổng tiền</p>
              <span className="font-bold text-tenant-foreground text-lg">
                {new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(Number(orderData.grand_total))}
              </span>
            </div>
          </div>

          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <p className="sf-muted mb-1">Khách hàng</p>
                <p className="font-semibold text-tenant-foreground">{orderData.customer_name}</p>
                <p className="sf-muted">{orderData.customer_phone}</p>
              </div>
              <div>
                <p className="sf-muted mb-1">Phương thức thanh toán</p>
                <p className="font-semibold text-tenant-foreground uppercase">
                  {orderData.payment_method === 'cod' ? 'Thanh toán tiền mặt' : 'Chuyển khoản'}
                </p>
              </div>
            </div>
            <div>
              <p className="sf-muted mb-1 text-sm">Địa chỉ nhận hàng</p>
              <p className="font-medium text-tenant-foreground text-sm">
                {orderData.shipping_address?.address}, {orderData.shipping_address?.city}
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
          <Link
            href="/"
            className="w-full sm:w-auto px-8 py-3.5 bg-tenant-primary text-tenant-primary-foreground rounded-xl font-bold hover:bg-tenant-primary/90 transition-colors shadow-lg shadow-tenant-primary/25 flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary focus-visible:ring-offset-2 focus-visible:ring-offset-tenant-surface"
          >
            <Home className="w-5 h-5" />
            Về trang chủ
          </Link>
          <Link
            href="/account"
            className="w-full sm:w-auto px-8 py-3.5 bg-tenant-surface border border-tenant-foreground/10 text-tenant-foreground rounded-xl font-bold hover:bg-tenant-background transition-colors flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary focus-visible:ring-offset-2 focus-visible:ring-offset-tenant-surface"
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
      <div className="sf-canvas min-h-screen flex items-center justify-center">
        <Loader2 className="w-10 h-10 text-tenant-foreground animate-spin" />
      </div>
    }>
      <SuccessContent />
    </Suspense>
  );
}
