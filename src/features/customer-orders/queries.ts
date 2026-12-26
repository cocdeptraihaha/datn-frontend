"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import customerApi from "@/lib/customerApi";
import { unwrapData, unwrapList } from "@/lib/apiEnvelope";
import { queryKeys } from "@/lib/query-keys";
import { adminPageInfo, type AdminPageInfo } from "@/lib/query-results";

export type CustomerHistoryOrderItem = {
  id: number | string;
  variant_id?: number | string | null;
  product_name: string;
  image_url?: string | null;
  variant_title?: string | null;
  sku?: string | null;
  price?: number | string | null;
  quantity: number;
  total?: number | string | null;
  options_snapshot?: Record<string, string> | null;
};

export type CustomerOrderRequestItem = {
  order_item_id: number | string;
  quantity: number;
};

export type CustomerOrderRequest = {
  id: number | string;
  type: "return" | "refund" | string;
  status: "pending" | "approved" | "rejected" | string;
  reason: string;
  items?: CustomerOrderRequestItem[] | null;
  amount_dong?: number | string | null;
  decision_note?: string | null;
  created_at: string;
};

export type CustomerOrderReturnRow = {
  id: number | string;
  status?: string | null;
  items?: CustomerOrderRequestItem[] | null;
  created_at?: string | null;
};

export type CustomerOrderRefundRow = {
  id: number | string;
  status?: string | null;
  amount_dong?: number | string | null;
  items?: CustomerOrderRequestItem[] | null;
  created_at?: string | null;
};

export type CustomerOrderActions = {
  can_cancel: boolean;
  can_request_return: boolean;
  can_request_refund: boolean;
  refundable_dong: number | string;
  requests: CustomerOrderRequest[];
  returns: CustomerOrderReturnRow[];
  refunds: CustomerOrderRefundRow[];
  returnable_items: CustomerOrderRequestItem[];
};

export type CustomerHistoryAddress = {
  name?: string | null;
  phone?: string | null;
  address?: string | null;
  ward?: string | null;
  district?: string | null;
  city?: string | null;
};

export type CustomerHistoryOrder = {
  id: number | string;
  order_number: string;
  status: string;
  grand_total: number | string;
  created_at: string;
  updated_at?: string | null;
  financial_status?: string | null;
  fulfillment_status?: string | null;
  payment_method?: string | null;
  customer_name?: string | null;
  customer_phone?: string | null;
  customer_email?: string | null;
  subtotal?: number | string | null;
  discount_total?: number | string | null;
  shipping_total?: number | string | null;
  shipping_address?: CustomerHistoryAddress | null;
  items?: CustomerHistoryOrderItem[];
  requests?: CustomerOrderRequest[];
  returns?: CustomerOrderReturnRow[];
  refunds?: CustomerOrderRefundRow[];
};

export const useCustomerOrdersQuery = (enabled = true) =>
  useQuery({
    queryKey: queryKeys.customerOrders,
    queryFn: async () => unwrapList<unknown>((await customerApi.get("/customer/orders")).data),
    enabled,
  });

export type CustomerOrderHistoryPage = {
  orders: CustomerHistoryOrder[];
  pageInfo: AdminPageInfo | null;
};

export const isCustomerOrderAccessError = (error: unknown): boolean => {
  if (isAxiosError(error)) {
    const status = error.response?.status;
    return status === 401 || status === 403;
  }
  if (typeof error === "object" && error !== null && "response" in error) {
    const response = (error as { response?: { status?: unknown } | null })
      .response;
    const status = response?.status;
    return status === 401 || status === 403;
  }
  return false;
};

export type CustomerOrderHistoryFilters = {
  status?: string;
  fulfillment_status?: string;
  financial_status?: string;
  sort?: "newest" | "oldest";
};

export function useCustomerOrderHistoryQuery(
  page: number,
  enabled = true,
  orderNumber: string | null = null,
  filters: CustomerOrderHistoryFilters = {},
) {
  return useQuery({
    queryKey: [
      ...queryKeys.customerOrders,
      "history",
      page,
      orderNumber,
      filters,
    ],
    queryFn: async ({ signal }) => {
      if (orderNumber) {
        try {
          const response = await customerApi.get(
            "/customer/orders/" + encodeURIComponent(orderNumber),
            { signal },
          );
          const order = unwrapData<CustomerHistoryOrder>(response.data);
          if (!order) return { orders: [], pageInfo: null };
          const matchesStatus =
            (filters.status === undefined ||
              order.status === filters.status) &&
            (filters.fulfillment_status === undefined ||
              order.fulfillment_status === filters.fulfillment_status) &&
            (filters.financial_status === undefined ||
              order.financial_status === filters.financial_status);

          return { orders: matchesStatus ? [order] : [], pageInfo: null };
        } catch (error) {
          if (isAxiosError(error) && error.response?.status === 404) {
            return { orders: [], pageInfo: null };
          }
          throw error;
        }
      }

      const response = await customerApi.get("/customer/orders", {
        params: { page, ...filters },
        signal,
      });
      const orders = unwrapList<CustomerHistoryOrder>(response.data);
      return { orders, pageInfo: adminPageInfo(response.data) };
    },
    enabled,
    staleTime: 0,
    refetchOnWindowFocus: true,
    refetchIntervalInBackground: false,
    refetchInterval: (query) =>
      isCustomerOrderAccessError(query.state.error) ? false : 30_000,
  });
}

export const useCustomerOrderDetailQuery = (orderNumber: string | null) =>
  useQuery({
    queryKey: [...queryKeys.customerOrders, "detail", orderNumber] as const,
    queryFn: async ({ signal }) => {
      const response = await customerApi.get(
        `/customer/orders/${encodeURIComponent(orderNumber ?? "")}`,
        { signal },
      );
      return unwrapData<CustomerHistoryOrder>(response.data);
    },
    enabled: orderNumber !== null,
  });

export const newCustomerRequestIdempotencyKey = () => {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (char) => {
    const value = Math.floor(Math.random() * 16);
    const hex = char === "x" ? value : (value & 0x3) | 0x8;
    return hex.toString(16);
  });
};

export const useCustomerOrderActionsQuery = (
  orderNumber: string | null,
  enabled = true,
) =>
  useQuery({
    queryKey: [...queryKeys.customerOrders, "actions", orderNumber] as const,
    queryFn: async ({ signal }) => {
      const response = await customerApi.get(
        `/customer/orders/${encodeURIComponent(orderNumber ?? "")}/actions`,
        { signal },
      );
      return unwrapData<CustomerOrderActions>(response.data);
    },
    enabled: enabled && orderNumber !== null && orderNumber !== "",
    staleTime: 0,
    refetchOnWindowFocus: true,
  });

export const useCancelCustomerOrderMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (orderNumber: string) =>
      (
        await customerApi.post(
          `/customer/orders/${encodeURIComponent(orderNumber)}/cancel`,
        )
      ).data,
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: queryKeys.customerOrders }),
  });
};

export type CustomerOrderRequestInput = {
  type: "return" | "refund";
  reason: string;
  items?: CustomerOrderRequestItem[];
  amount_dong?: number;
  idempotency_key: string;
};

export const useCreateCustomerOrderRequestMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      orderNumber,
      ...body
    }: CustomerOrderRequestInput & { orderNumber: string }) =>
      (
        await customerApi.post(
          `/customer/orders/${encodeURIComponent(orderNumber)}/requests`,
          body,
        )
      ).data,
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: queryKeys.customerOrders }),
  });
};
