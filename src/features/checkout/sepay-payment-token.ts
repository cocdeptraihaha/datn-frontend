import { useSyncExternalStore } from "react";

export const SEPAY_PAYMENT_TOKEN_PREFIX = "sepay_payment_token:";

const noopSubscribe = () => () => {};

export const sepayPaymentTokenKey = (orderNumber: string) =>
  `${SEPAY_PAYMENT_TOKEN_PREFIX}${orderNumber}`;

export function readPaymentToken(orderNumber: string | null) {
  if (!orderNumber || typeof window === "undefined") return null;
  try {
    return window.sessionStorage.getItem(sepayPaymentTokenKey(orderNumber));
  } catch {
    return null;
  }
}

export function usePaymentToken(orderNumber: string | null) {
  return useSyncExternalStore<string | null | undefined>(
    noopSubscribe,
    () => readPaymentToken(orderNumber),
    () => undefined,
  );
}
