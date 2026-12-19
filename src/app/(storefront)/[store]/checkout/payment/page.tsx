"use client";

import { Suspense } from "react";
import PaymentStatusContent from "@/features/checkout/payment/PaymentStatusContent";
import { PaymentLoading } from "@/features/checkout/payment/payment-ui";

export default function CheckoutPaymentPage() {
  return (
    <main className="sf-canvas min-h-screen px-4 py-10 sm:px-6 max-sm:py-6">
      <div className="mx-auto w-full max-w-3xl">
        <Suspense
          fallback={<PaymentLoading label="Đang tải thông tin thanh toán..." />}
        >
          <PaymentStatusContent />
        </Suspense>
      </div>
    </main>
  );
}
