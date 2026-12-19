"use client";

import { Suspense } from "react";
import { Loader2 } from "lucide-react";
import CheckoutView from "@/features/checkout/CheckoutView";

export default function CheckoutPage() {
  return (
    <Suspense
      fallback={
        <div className="sf-canvas min-h-screen flex items-center justify-center">
          <Loader2 className="w-8 h-8 text-tenant-foreground animate-spin" />
        </div>
      }
    >
      <CheckoutView />
    </Suspense>
  );
}
