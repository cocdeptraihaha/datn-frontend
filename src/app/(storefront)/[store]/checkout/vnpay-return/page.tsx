"use client";

import { Suspense } from "react";
import { CheckoutLoading } from "@/features/checkout/CheckoutLoading";
import { VNPayReturnContent } from "@/features/checkout/vnpay-return/VNPayReturnContent";

export default function VNPayReturnPage() {
  return (
    <Suspense fallback={<CheckoutLoading />}>
      <VNPayReturnContent />
    </Suspense>
  );
}
