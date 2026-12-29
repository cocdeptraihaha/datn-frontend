"use client";

import { useEffect, useRef, useState } from "react";
import {
  useCheckoutQuoteMutation,
  type CheckoutQuote,
  type CheckoutQuoteContact,
} from "@/features/checkout/queries";
import { readApiError } from "@/lib/auth-storefront-schema";
import { newIdempotencyKey } from "./checkout-helpers";

export type UseCheckoutQuoteOptions = {
  cartReady: boolean;
  cartKey?: string;
  customerKey?: string;
  salesBlocked: boolean;
  buySession: string | null;
  suspensionMessage: string;
  readContact?: () => CheckoutQuoteContact;
};

const LOAD_QUOTE_FALLBACK =
  "Không thể tính giá đơn hàng. Vui lòng thử lại.";
const APPLY_COUPON_FALLBACK =
  "Không thể áp dụng mã giảm giá. Vui lòng kiểm tra lại mã hoặc xóa mã để dùng giá gốc.";

const readQuoteErrorMessage = (error: unknown, fallback: string): string => {
  const info = readApiError(error);
  const firstValidation = info.errors
    ? Object.values(info.errors)
        .flatMap((value) => (Array.isArray(value) ? value : [value]))
        .find((message) => typeof message === "string" && message.trim().length > 0)
    : undefined;
  const serverMessage = info.message?.trim();

  if (serverMessage && !/^The given data was invalid\.?$/i.test(serverMessage)) {
    return serverMessage;
  }
  if (firstValidation) return firstValidation;
  if (serverMessage) return serverMessage;
  return fallback;
};

const readSuspensionError = (
  error: unknown,
  suspensionMessage: string,
): string | null => {
  const response = (
    error as {
      response?: {
        status?: number;
        data?: { code?: string; message?: string };
      };
    }
  )?.response;
  const blocked =
    response?.status === 423 || response?.data?.code === "tenant_suspended" || response?.data?.code === "subscription_required";
  if (!blocked) return null;
  return response?.data?.message || suspensionMessage;
};

const resolveSessionId = (buySession: string | null): string => {
  if (buySession) return buySession;
  if (typeof window === "undefined") return "";
  return localStorage.getItem("cart_session_id") || "";
};

export function useCheckoutQuote({
  cartReady,
  cartKey,
  customerKey,
  salesBlocked,
  buySession,
  suspensionMessage,
  readContact,
}: UseCheckoutQuoteOptions) {
  const quoteMutation = useCheckoutQuoteMutation();
  const [quote, setQuote] = useState<CheckoutQuote | null>(null);
  const [couponCode, setCouponCode] = useState("");
  const [appliedCouponCode, setAppliedCouponCode] = useState<string | null>(null);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [repriceNotice, setRepriceNotice] = useState<string | null>(null);
  const [idempotencyKey, setIdempotencyKey] = useState(newIdempotencyKey);
  const [pendingCount, setPendingCount] = useState(0);

  const sessionId = resolveSessionId(buySession);
  const mountedRef = useRef(true);
  const appliedRef = useRef<{ sessionId: string; customerKey?: string; code: string } | null>(null);
  const lastContactKeyRef = useRef<string | null>(null);
  const activeRequestIdRef = useRef(0);
  const applyRequestIdRef = useRef<number | null>(null);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  // Fetch a fresh base quote whenever the cart becomes ready or the session
  // changes. Any pending quote and previous token are invalidated first.
  useEffect(() => {
    activeRequestIdRef.current += 1;
    const requestId = activeRequestIdRef.current;
    let cancelled = false;

    (async () => {
      setQuote(null);
      setAppliedCouponCode(null);
      setQuoteError(null);

      if (!cartReady || salesBlocked || !sessionId) {
        appliedRef.current = null;
        return;
      }

      const prior = appliedRef.current;
      const retained = prior?.sessionId === sessionId && prior.customerKey === customerKey ? prior.code : null;
      if (!retained) appliedRef.current = null;

      setPendingCount((count) => count + 1);
      try {
        let retainedCode = retained;
        const contact = readContact?.() ?? {};
        let fresh: CheckoutQuote;
        try {
          fresh = (await quoteMutation.mutateAsync({ session_id: sessionId, coupon_code: retained, ...contact })) as CheckoutQuote;
        } catch (err: unknown) {
          const code = (err as { response?: { data?: { code?: string } } })?.response?.data?.code;
          if (!retained || !code?.startsWith("discount_")) throw err;
          if (cancelled || requestId !== activeRequestIdRef.current) return;
          retainedCode = null;
          appliedRef.current = null;
          setRepriceNotice("Mã đã chọn không còn áp dụng cho giỏ hàng này. Vui lòng kiểm tra lại tổng tiền.");
          fresh = (await quoteMutation.mutateAsync({ session_id: sessionId, coupon_code: null, ...contact })) as CheckoutQuote;
        }

        if (cancelled || requestId !== activeRequestIdRef.current) return;
        setQuote(fresh);
        lastContactKeyRef.current = JSON.stringify(contact);
        setAppliedCouponCode(retainedCode);
        setQuoteError(null);
      } catch (err: unknown) {
        if (cancelled || requestId !== activeRequestIdRef.current) return;
        setQuoteError(readQuoteErrorMessage(err, LOAD_QUOTE_FALLBACK));
        setQuote(null);
      } finally {
        if (mountedRef.current) {
          setPendingCount((count) => Math.max(0, count - 1));
        }
      }
    })();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cartReady, cartKey, customerKey, salesBlocked, buySession, sessionId]);

  const activeQuote = salesBlocked ? null : quote;
  const activeQuoteError = salesBlocked ? suspensionMessage : quoteError;

  const setCouponInput = (value: string) => {
    setCouponCode(value.toUpperCase());
    setQuoteError(null);
  };

  const refreshQuote = async (suggestedCode?: string) => {
    if (salesBlocked) {
      setQuote(null);
      setQuoteError(suspensionMessage);
      return;
    }
    if (!sessionId) return;
    if (
      applyRequestIdRef.current !== null &&
      applyRequestIdRef.current === activeRequestIdRef.current
    ) {
      return;
    }

    const desiredCoupon = (suggestedCode ?? couponCode).trim() || null;

    const contact = readContact?.() ?? {};
    const contactKey = JSON.stringify(contact);
    if (desiredCoupon === appliedCouponCode && quote && lastContactKeyRef.current === contactKey) {
      setQuoteError(null);
      return;
    }

    const requestId = ++activeRequestIdRef.current;
    applyRequestIdRef.current = requestId;
    setPendingCount((count) => count + 1);
    setQuoteError(null);

    try {
      const fresh = (await quoteMutation.mutateAsync({
        session_id: sessionId,
        coupon_code: desiredCoupon,
        ...contact,
      })) as CheckoutQuote;

      if (!mountedRef.current || requestId !== activeRequestIdRef.current) return;
      setQuote(fresh);
      lastContactKeyRef.current = contactKey;
      appliedRef.current = desiredCoupon ? { sessionId, customerKey, code: desiredCoupon } : null;
      setAppliedCouponCode(desiredCoupon);
      if (suggestedCode !== undefined) setCouponCode(suggestedCode);
      setQuoteError(null);
    } catch (err: unknown) {
      if (!mountedRef.current || requestId !== activeRequestIdRef.current) return;
      if (suggestedCode !== undefined) {
        // A code can expire or run out after the suggestion was displayed.
        setQuote((previous) => previous ? { ...previous, recommended_coupon: null } : previous);
      }
      const blocked = readSuspensionError(err, suspensionMessage);
      setQuoteError(
        blocked ?? readQuoteErrorMessage(err, APPLY_COUPON_FALLBACK),
      );
    } finally {
      if (applyRequestIdRef.current === requestId) {
        applyRequestIdRef.current = null;
      }
      if (mountedRef.current) {
        setPendingCount((count) => Math.max(0, count - 1));
      }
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
    appliedCouponCode,
    repriceNotice,
    idempotencyKey,
    quotePending: pendingCount > 0,
    activeQuote,
    activeQuoteError,
    setCouponInput,
    refreshQuote,
    adoptStaleQuote,
    markQuoteExpired,
  };
}
