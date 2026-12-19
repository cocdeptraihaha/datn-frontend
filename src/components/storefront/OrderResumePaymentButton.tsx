"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, RotateCcw } from "lucide-react";

import customerApi from "@/lib/customerApi";
import type { CustomerHistoryOrder } from "@/features/customer-orders/queries";

const PAYMENT_TOKEN_PREFIX = "sepay_payment_token:";

export type CustomerOrderWithPayment = CustomerHistoryOrder & {
  payment_method?: string | null;
};

function describeRequestError(error: unknown): string {
  if (typeof error === "object" && error !== null && "response" in error) {
    const response = (
      error as {
        response?: { status?: unknown; data?: { code?: unknown } };
      }
    ).response;
    const status =
      typeof response?.status === "number" ? `status ${response.status}` : null;
    const code =
      typeof response?.data?.code === "string" ? response.data.code : null;
    return [status, code].filter(Boolean).join(" ") || "request failed";
  }
  return error instanceof Error ? error.message : "unknown error";
}

type ResumeEnvelope = {
  data?: {
    order_number?: string;
    bank_hub_payment_token?: string | null;
    payment_token?: string | null;
  };
  meta?: {
    bank_hub_payment_token?: string | null;
    payment_token?: string | null;
  };
};

export function OrderResumePaymentButton({
  order,
}: {
  order: CustomerOrderWithPayment;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inFlightRef = useRef(false);

  const canResume =
    order.payment_method === "banking" &&
    order.financial_status === "pending" &&
    order.status !== "cancelled";

  if (!canResume) return null;

  const handleResume = async () => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    setLoading(true);
    setError(null);

    try {
      const response = await customerApi.post(
        `/customer/orders/${encodeURIComponent(String(order.id))}/payment/resume`,
      );
      const body = (response.data ?? {}) as ResumeEnvelope;
      const paymentToken =
        body.meta?.bank_hub_payment_token ??
        body.data?.bank_hub_payment_token ??
        body.meta?.payment_token ??
        body.data?.payment_token ??
        null;
      const orderNumber = body.data?.order_number ?? order.order_number;

      if (typeof paymentToken !== "string" || paymentToken === "") {
        throw new Error("MISSING_PAYMENT_TOKEN");
      }

      window.sessionStorage.setItem(
        `${PAYMENT_TOKEN_PREFIX}${orderNumber}`,
        paymentToken,
      );
      router.push(
        `/checkout/payment?order_number=${encodeURIComponent(orderNumber)}`,
      );
    } catch (err) {
      console.error("customer payment resume failed", describeRequestError(err));
      setError("Không thể tiếp tục thanh toán đơn này. Vui lòng thử lại.");
    } finally {
      inFlightRef.current = false;
      setLoading(false);
    }
  };

  return (
    <div className="flex min-w-0 flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={() => void handleResume()}
        disabled={loading}
        className="inline-flex min-h-11 items-center gap-1.5 rounded-md bg-tenant-primary px-3 py-1.5 text-sm font-medium text-tenant-primary-foreground transition hover:bg-tenant-primary/90 focus:outline-none focus:ring-2 focus:ring-tenant-primary focus:ring-offset-2 focus:ring-offset-tenant-surface disabled:cursor-not-allowed disabled:opacity-60"
      >
        {loading ? (
          <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
        ) : (
          <RotateCcw aria-hidden="true" className="h-4 w-4" />
        )}
        {loading ? "Đang mở..." : "Tiếp tục thanh toán"}
      </button>
      {error ? (
        <p role="alert" className="w-full text-sm font-medium text-rose-700">
          {error}
        </p>
      ) : null}
    </div>
  );
}
