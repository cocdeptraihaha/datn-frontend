"use client";

import { Suspense } from "react";
import { CheckoutLoading } from "@/features/checkout/CheckoutLoading";
import { SuccessContent } from "@/features/checkout/success/SuccessContent";

export default function CheckoutSuccessPage() {
  return (
    <Suspense fallback={<CheckoutLoading />}>
      <SuccessContent />
    </Suspense>
  );
}
