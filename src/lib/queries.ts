"use client";

import { useCallback } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import api from "@/lib/api";

export type ListParams = Record<string, unknown>;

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
  shipping_address: { address: string; city: string };
  payment_method: string;
  notes: string | null;
};

export const queryKeys = {
  tenantInfo: ["tenant-info"] as const,
  categories: (params?: ListParams) => ["categories", params ?? {}] as const,
  products: (params?: ListParams) => ["products", params ?? {}] as const,
  adminCategories: (params?: ListParams) => ["admin", "categories", params ?? {}] as const,
  adminProducts: (params?: ListParams) => ["admin", "products", params ?? {}] as const,
  adminList: (resource: string, params?: ListParams) => ["admin", resource, params ?? {}] as const,
  adminDashboard: ["admin", "dashboard"] as const,
  adminOrderDetail: (identifier: string) => ["admin", "orders", identifier, "detail"] as const,
  subscriptionPlans: ["subscription", "plans"] as const,
  subscriptionState: ["subscription", "state"] as const,
  superadminDashboard: ["superadmin", "dashboard"] as const,
  superadminList: (resource: string, params?: ListParams) =>
    ["superadmin", resource, params ?? {}] as const,
  reviews: (productId: string | number) => ["products", String(productId), "reviews"] as const,
  accessContext: ["admin", "access-context"] as const,
  authMe: ["auth", "me"] as const,
  cart: ["cart"] as const,
  product: (identifier: string | number) => ["products", String(identifier)] as const,
  order: (orderNumber: string) => ["orders", orderNumber] as const,
  vnpayCallback: (params: Record<string, string>) => ["checkout", "vnpay-callback", params] as const,
};

export const useTenantInfoQuery = (enabled = true) =>
  useQuery({
    queryKey: queryKeys.tenantInfo,
    queryFn: async () => (await api.get("/tenant-info")).data,
    enabled,
  });

export const useCategoriesQuery = (params?: ListParams, enabled = true) =>
  useQuery({
    queryKey: queryKeys.categories(params),
    queryFn: async () => (await api.get("/categories", { params })).data,
    enabled,
  });

export const useProductsQuery = (params?: ListParams, enabled = true) =>
  useQuery({
    queryKey: queryKeys.products(params),
    queryFn: async () => (await api.get("/products", { params })).data,
    enabled,
  });

export const useProductReviewsQuery = (productId: string | number, enabled = true) =>
  useQuery({
    queryKey: queryKeys.reviews(productId),
    queryFn: async () => (await api.get(`/products/${productId}/reviews`)).data,
    enabled,
  });

export const useAccessContextQuery = () =>
  useQuery({
    queryKey: queryKeys.accessContext,
    queryFn: async () => (await api.get("/admin/access-context")).data,
  });

export const useAuthMeQuery = (enabled = true) =>
  useQuery({
    queryKey: queryKeys.authMe,
    queryFn: async () => (await api.get("/auth/me")).data,
    enabled,
  });

export const useAdminListQuery = (resource: string, params?: ListParams, enabled = true) =>
  useQuery({
    queryKey: queryKeys.adminList(resource, params),
    queryFn: async () => (await api.get(`/admin/${resource}`, { params })).data,
    enabled,
  });

export const useSuperadminListQuery = (resource: string, params?: ListParams, enabled = true) =>
  useQuery({
    queryKey: queryKeys.superadminList(resource, params),
    queryFn: async () => (await api.get(`/superadmin/${resource}`, { params })).data,
    enabled,
  });

export const useSuperadminInvalidate = () => {
  const queryClient = useQueryClient();
  return useCallback(
    (resource: string) => {
      void queryClient.invalidateQueries({ queryKey: ["superadmin", resource] });
    },
    [queryClient],
  );
};

/** Rows of an admin list response: `{ data: [...] }` or a bare array. */
export const adminRows = <T,>(data: unknown): T[] => {
  const rows = (data as { data?: unknown } | undefined)?.data ?? data;
  return Array.isArray(rows) ? (rows as T[]) : [];
};

/** Invalidate admin list caches; pass `storefront` when the edit affects public pages. */
export const useAdminInvalidate = () => {
  const queryClient = useQueryClient();
  return useCallback(
    (resources: string | string[], storefront = false) => {
      for (const resource of Array.isArray(resources) ? resources : [resources]) {
        void queryClient.invalidateQueries({ queryKey: ["admin", resource] });
      }
      if (storefront) {
        void queryClient.invalidateQueries({ queryKey: ["products"] });
        void queryClient.invalidateQueries({ queryKey: ["categories"] });
      }
    },
    [queryClient],
  );
};

export const useCartQuery = (enabled = true) =>
  useQuery({
    queryKey: queryKeys.cart,
    queryFn: async () => (await api.get("/cart")).data,
    enabled,
  });

export const useProductQuery = (identifier: string | number, enabled = true) =>
  useQuery({
    queryKey: queryKeys.product(identifier),
    queryFn: async () => (await api.get(`/products/${identifier}`)).data,
    enabled,
  });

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

// Cart mutations write the server's cart snapshot into the shared cache, so the
// drawer, header badge and cart page stay in sync without refetching.

export const useAddCartItemMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: { variant_id: number; quantity: number }) =>
      (await api.post("/cart/items", payload)).data,
    onSuccess: (data) => queryClient.setQueryData(queryKeys.cart, data),
  });
};

export const useUpdateCartItemMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: { itemId: number; quantity: number }) =>
      (await api.put(`/cart/items/${payload.itemId}`, { quantity: payload.quantity })).data,
    onSuccess: (data) => queryClient.setQueryData(queryKeys.cart, data),
  });
};

export const useRemoveCartItemMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (itemId: number) => (await api.delete(`/cart/items/${itemId}`)).data,
    onSuccess: (data) => queryClient.setQueryData(queryKeys.cart, data),
  });
};

export const useCheckoutMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CheckoutPayload) => (await api.post("/checkout", payload)).data,
    // The backend clears the cart as part of checkout.
    onSuccess: () => queryClient.setQueryData(queryKeys.cart, { cart: { items: [] } }),
  });
};
