"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import api from "@/lib/api";
import customerApi, { getCustomerToken } from "@/lib/customerApi";
import { unwrapData } from "@/lib/apiEnvelope";
import { queryKeys } from "@/lib/query-keys";

export type VnpayCallbackResult = {
  success: boolean;
  message: string;
  order?: {
    order_number?: string;
    financial_status?: string;
    grand_total?: string | number;
  };
};

export type CheckoutPayload = {
  session_id: string;
  customer_name: string;
  customer_phone: string;
  customer_email: string | null;
  shipping_address: {
    address: string;
    city?: string;
    ward?: string;
    province_code?: number | null;
    ward_code?: number | null;
  };
  payment_method: string;
  notes: string | null;
  /** Optional coupon; the server re-validates it and never trusts a client discount. */
  couponCode?: string | null;
  /** Authoritative quote this submission is confirming (server rejects stale ones). */
  quoteToken?: string | null;
  idempotencyKey?: string | null;
  /** Client-only: set for a buy-now checkout so the shopper's cart is untouched. */
  buySession?: string | null;
};

export type CheckoutQuoteLine = {
  variant_id: number;
  product_name: string;
  sku: string;
  unit_price: string;
  unit_price_dong: number;
  quantity: number;
  line_total_dong: number;
  discount_dong: number;
  line_net_dong: number;
  rounding_adjustment_dong: number;
  legacy_fraction_present: boolean;
  options_snapshot?: Record<string, string> | null;
};

export type CheckoutQuote = {
  token: string;
  status: string;
  currency: string;
  expires_at: string | null;
  lines: CheckoutQuoteLine[];
  subtotal: string;
  discount_total: string;
  shipping_total: string;
  tax_total: string;
  grand_total: string;
  subtotal_dong: number;
  discount_dong: number;
  shipping_total_dong?: number;
  shipping_dong: number;
  tax_dong: number;
  grand_total_dong: number;
  discount: { code: string; type: string; value: string; amount_dong: number } | null;
  shipping_policy: { code: string; label: string; amount_dong: number };
  tax_profile: { status: string; determined: boolean; note?: string };
  seller: { name: string; tenant_id: string; domain: string | null };
  payment_methods: Array<{ code: string; label: string; available: boolean; requires_positive_total: boolean }>;
};

export const useOrderQuery = (orderNumber: string | null) =>
  useQuery({
    queryKey: queryKeys.order(orderNumber ?? ""),
    queryFn: async () => (await api.get(`/orders/${orderNumber}`)).data,
    enabled: Boolean(orderNumber),
  });

export const useVnpayCallbackQuery = (params: Record<string, string> | null) =>
  useQuery({
    queryKey: queryKeys.vnpayCallback(params ?? {}),
    enabled: Boolean(params?.vnp_TxnRef),
    retry: false,
    queryFn: async (): Promise<VnpayCallbackResult> => {
      try {
        return (await api.get("/checkout/vnpay-callback", { params: params ?? {} })).data;
      } catch (err) {
        const response = (err as { response?: { data?: { message?: string; order?: VnpayCallbackResult["order"] } } })
          .response?.data;
        return {
          success: false,
          message: response?.message || "Xác thực giao dịch VNPAY không thành công",
          order: response?.order,
        };
      }
    },
  });

export const useCheckoutQuoteMutation = () =>
  useMutation({
    // Server-authoritative repricing. Unwrap the `{data}` envelope here so every
    // caller gets the quote itself, never the transport wrapper.
    mutationFn: async (payload: { session_id: string; coupon_code?: string | null }) =>
      unwrapData<CheckoutQuote>((await api.post("/checkout/quote", payload)).data),
  });

export const useCheckoutMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CheckoutPayload) => {
      const body = {
        session_id: payload.session_id,
        customer_name: payload.customer_name,
        customer_phone: payload.customer_phone,
        customer_email: payload.customer_email,
        shipping_address: payload.shipping_address,
        payment_method: payload.payment_method,
        notes: payload.notes,
        coupon_code: payload.couponCode ?? null,
        quote_token: payload.quoteToken ?? null,
      };
      const headers = payload.idempotencyKey
        ? { "Idempotency-Key": payload.idempotencyKey }
        : undefined;
      const config = headers ? { headers } : undefined;

      // Signed-in shoppers use the customer client so its interceptor sends
      // the Bearer token for the tenant host. Guests keep the guest API; its
      // interceptor no longer attaches the merchant token to /checkout.
      if (getCustomerToken()) {
        return (await customerApi.post("/checkout", body, config)).data;
      }

      return (await api.post("/checkout", body, config)).data;
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.customerOrders });
      if (variables.buySession) {
        queryClient.removeQueries({
          queryKey: ["cart", "session", variables.buySession],
        });
        return;
      }
      queryClient.setQueryData(queryKeys.cart, { data: { items: [] } });
    },
  });
};
