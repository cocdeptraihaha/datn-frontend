"use client";

import { useEffect, useState } from "react";
import {
  useCheckoutQuoteMutation,
  type CheckoutQuote,
} from "@/features/checkout/queries";
import { readApiError } from "@/lib/auth-storefront-schema";
import { newIdempotencyKey } from "./checkout-helpers";

export type UseCheckoutQuoteOptions = {
  cartReady: boolean;
  salesBlocked: boolean;
  buySession: string | null;
  suspensionMessage: string;
};

export function useCheckoutQuote({
  cartReady,
  salesBlocked,
  buySession,
  suspensionMessage,
}: UseCheckoutQuoteOptions) {
  const quoteMutation = useCheckoutQuoteMutation();
  const [quote, setQuote] = useState<CheckoutQuote | null>(null);
  const [couponCode, setCouponCode] = useState("");
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [repriceNotice, setRepriceNotice] = useState<string | null>(null);
  const [idempotencyKey, setIdempotencyKey] = useState(newIdempotencyKey);

  // Fetch the live quote whenever the real cart is ready or the coupon changes,
  // so the shopper sees server-authoritative totals before ever submitting.
  useEffect(() => {
    if (!cartReady || salesBlocked) return;

    let cancelled = false;
    const sessionId = buySession || localStorage.getItem("cart_session_id") || "";
    if (!sessionId) return;

    (async () => {
      try {
        const fresh = (await quoteMutation.mutateAsync({
          session_id: sessionId,
          coupon_code: couponCode.trim() || null,
        })) as CheckoutQuote;

        if (!cancelled) {
          setQuote(fresh);
          setQuoteError(null);
        }
      } catch (err: unknown) {
        if (cancelled) return;
        const data = readApiError(err);
        setQuoteError(data.message || "Không thể tính giá đơn hàng.");
        setQuote(null);
      }
    })();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cartReady, couponCode, buySession, salesBlocked]);

  const activeQuote = salesBlocked ? null : quote;
  const activeQuoteError = salesBlocked ? suspensionMessage : quoteError;

  const setCouponInput = (value: string) => {
    setCouponCode(value.toUpperCase());
    setQuote(null);
  };

  const refreshQuote = async () => {
    if (salesBlocked) {
      setQuote(null);
      setQuoteError(suspensionMessage);
      return;
    }
    const sessionId = buySession || localStorage.getItem("cart_session_id") || "";

    try {
      const fresh = (await quoteMutation.mutateAsync({
        session_id: sessionId,
        coupon_code: couponCode.trim() || null,
      })) as CheckoutQuote;
      setQuote(fresh);
      setQuoteError(null);
    } catch (err: unknown) {
      const data = readApiError(err);
      const response = (err as {
        response?: { status?: number; data?: { code?: string; message?: string } };
      })?.response;
      const blocked =
        response?.status === 423 || response?.data?.code === "tenant_suspended";
      setQuoteError(
        blocked
          ? response?.data?.message || suspensionMessage
          : data.message || "Không thể tính giá. Vui lòng kiểm tra mã giảm giá.",
      );
      setQuote(null);
    }
  };

  const adoptStaleQuote = (next: CheckoutQuote) => {
    setQuote(next);
    setRepriceNotice(
      "Giá hoặc khuyến mãi vừa thay đổi. Vui lòng kiểm tra lại tổng tiền và bấm xác nhận lần nữa.",
    );
    setIdempotencyKey(newIdempotencyKey());
  };

  const markQuoteExpired = () => {
    setQuote(null);
    setRepriceNotice(
      "Phiên giá đã hết hạn. Đang tải lại giá mới — vui lòng xác nhận lại.",
    );
    setIdempotencyKey(newIdempotencyKey());
  };

  return {
    couponCode,
    repriceNotice,
    idempotencyKey,
    quotePending: quoteMutation.isPending,
    activeQuote,
    activeQuoteError,
    setCouponInput,
    refreshQuote,
    adoptStaleQuote,
    markQuoteExpired,
  };
}
