"use client";

import { useQuery } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import customerApi from "@/lib/customerApi";
import { unwrapData, unwrapList } from "@/lib/apiEnvelope";
import { queryKeys } from "@/lib/query-keys";
import { adminPageInfo, type AdminPageInfo } from "@/lib/query-results";

export type CustomerHistoryOrderItem = {
  id: number | string;
  product_name: string;
  quantity: number;
  total?: number | string | null;
};

export type CustomerHistoryOrder = {
  id: number | string;
  order_number: string;
  status: string;
  grand_total: number | string;
  created_at: string;
  financial_status?: string | null;
  fulfillment_status?: string | null;
  items?: CustomerHistoryOrderItem[];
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
