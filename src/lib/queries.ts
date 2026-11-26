"use client";

import { useCallback } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import api from "@/lib/api";
import customerApi from "@/lib/customerApi";
import { fetchProvinces, fetchWards } from "@/lib/provinces";
import type { SitePageSummary } from "@/page-builder/services/site-pages";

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
  shipping_address: {
    address: string;
    city?: string;
    ward?: string;
    province_code?: number | null;
    ward_code?: number | null;
  };
  payment_method: string;
  notes: string | null;
  /** Client-only: set for a buy-now checkout so the shopper's cart is untouched. */
  buySession?: string | null;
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
  adminCustomerDetail: (identifier: string | number) =>
    ["admin", "customers", String(identifier), "detail"] as const,
  subscriptionPlans: ["subscription", "plans"] as const,
  subscriptionState: ["subscription", "state"] as const,
  superadminDashboard: ["superadmin", "dashboard"] as const,
  superadminList: (resource: string, params?: ListParams) =>
    ["superadmin", resource, params ?? {}] as const,
  reviews: (productId: string | number) => ["products", String(productId), "reviews"] as const,
  accessContext: ["admin", "access-context"] as const,
  authMe: ["auth", "me"] as const,
  customerOrders: ["customer", "orders"] as const,
  provinces: ["provinces"] as const,
  wards: (provinceCode: number) => ["provinces", provinceCode, "wards"] as const,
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

/** Shared query options so prefetching and hooks always hit the same cache key. */
export const adminListQueryOptions = (resource: string, params?: ListParams) => ({
  queryKey: queryKeys.adminList(resource, params),
  queryFn: async () => (await api.get(`/admin/${resource}`, { params })).data,
});

export const adminDashboardQueryOptions = {
  queryKey: queryKeys.adminDashboard,
  queryFn: async () => (await api.get("/admin/dashboard")).data,
};

export const sitePagesQueryOptions = {
  queryKey: queryKeys.adminList("site-pages"),
  queryFn: async () => {
    const res = await api.get<{ pages: SitePageSummary[] }>("/admin/site-pages");
    return res.data.pages ?? [];
  },
};

export const useAdminListQuery = (resource: string, params?: ListParams, enabled = true) =>
  useQuery({ ...adminListQueryOptions(resource, params), enabled });

/**
 * Warm the destination page's cache when its sidebar link is hovered/focused,
 * so admin screens paint immediately instead of waiting for a cold fetch.
 */
export const useAdminPrefetch = () => {
  const queryClient = useQueryClient();
  return useCallback(
    (href: string) => {
      switch (href) {
        case "/admin":
          void queryClient.prefetchQuery(adminDashboardQueryOptions);
          return;
        case "/admin/online-store/pages":
          void queryClient.prefetchQuery(sitePagesQueryOptions);
          return;
        case "/admin/orders":
        case "/admin/customers":
        case "/admin/categories":
        case "/admin/attributes":
        case "/admin/products":
        case "/admin/reviews":
        case "/admin/media":
        case "/admin/staff":
        case "/admin/discounts":
        case "/admin/locations":
          void queryClient.prefetchQuery(
            adminListQueryOptions(href.replace("/admin/", "")),
          );
          return;
        default:
          return;
      }
    },
    [queryClient],
  );
};

export const useCustomerOrdersQuery = (enabled = true) =>
  useQuery({
    queryKey: queryKeys.customerOrders,
    queryFn: async () => (await customerApi.get("/customer/orders")).data.data ?? [],
    enabled,
  });

// Administrative data changes rarely; keep it in memory for a day.
const ADMINISTRATIVE_STALE_TIME = 24 * 60 * 60 * 1000;

export const useProvincesQuery = () =>
  useQuery({
    queryKey: queryKeys.provinces,
    queryFn: fetchProvinces,
    staleTime: ADMINISTRATIVE_STALE_TIME,
    gcTime: ADMINISTRATIVE_STALE_TIME,
    retry: 1,
  });

export const useWardsQuery = (provinceCode: number | null) =>
  useQuery({
    queryKey: queryKeys.wards(provinceCode ?? 0),
    queryFn: () => fetchWards(provinceCode as number),
    enabled: Boolean(provinceCode),
    staleTime: ADMINISTRATIVE_STALE_TIME,
    gcTime: ADMINISTRATIVE_STALE_TIME,
    retry: 1,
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

export const useCartQuery = (enabled = true, cartSession?: string) =>
  useQuery({
    queryKey: cartSession ? (["cart", "session", cartSession] as const) : queryKeys.cart,
    queryFn: async () =>
      (
        await api.get(
          "/cart",
          cartSession ? { headers: { "X-Cart-Session": cartSession } } : undefined,
        )
      ).data,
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

// Cart mutations update the shared cache optimistically so the drawer, header
// badge and cart page react immediately; the server snapshot replaces it when
// the request settles and the previous snapshot is restored on failure.

export interface CartItemLike {
  id: number;
  variant_id: number;
  quantity: number;
  variant: {
    id: number;
    sku: string;
    price: string | number;
    stock_quantity: number;
    options_summary?: Record<string, string> | null;
    product: {
      id: number;
      name: string;
      slug: string;
      thumbnail?: { media?: { url?: string } } | null;
    };
  };
}

type CartData = { cart?: { items?: CartItemLike[] } } | undefined;

export interface AddCartItemInput {
  variant_id: number;
  quantity: number;
  /** Variant snapshot used only to render the optimistic cart row. */
  variant?: Omit<CartItemLike["variant"], "id"> & { id?: number };
  /** Throwaway cart session for buy-now; skips the shared cart cache entirely. */
  cartSession?: string;
}

const cartItems = (data: CartData): CartItemLike[] => data?.cart?.items ?? [];

const withCartItems = (data: CartData, items: CartItemLike[]): CartData => ({
  ...(data ?? {}),
  cart: { ...(data?.cart ?? {}), items },
});

// Temporary negative id marks an optimistic row so the drawer can disable its
// controls until the server confirms it.
const optimisticItemId = () => -Date.now();

export const useAddCartItemMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ variant_id, quantity, cartSession }: AddCartItemInput) =>
      (
        await api.post(
          "/cart/items",
          { variant_id, quantity },
          cartSession ? { headers: { "X-Cart-Session": cartSession } } : undefined,
        )
      ).data,
    onMutate: async ({ variant_id, quantity, variant, cartSession }) => {
      if (cartSession) return { previous: undefined };
      await queryClient.cancelQueries({ queryKey: queryKeys.cart });
      const previous = queryClient.getQueryData<CartData>(queryKeys.cart);
      if (variant) {
        queryClient.setQueryData<CartData>(queryKeys.cart, (old) => {
          const items = cartItems(old);
          const existing = items.find((item) => item.variant_id === variant_id);
          if (existing) {
            return withCartItems(
              old,
              items.map((item) =>
                item.variant_id === variant_id
                  ? { ...item, quantity: item.quantity + quantity }
                  : item,
              ),
            );
          }
          return withCartItems(old, [
            ...items,
            {
              id: optimisticItemId(),
              variant_id,
              quantity,
              variant: { ...variant, id: variant_id },
            },
          ]);
        });
      }
      return { previous };
    },
    onError: (_error, variables, context) => {
      if (!variables.cartSession && context?.previous) {
        queryClient.setQueryData(queryKeys.cart, context.previous);
      }
    },
    onSuccess: (data, variables) => {
      if (!variables.cartSession) {
        queryClient.setQueryData(queryKeys.cart, data);
      }
    },
  });
};

export const useUpdateCartItemMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: { itemId: number; quantity: number }) =>
      (await api.put(`/cart/items/${payload.itemId}`, { quantity: payload.quantity })).data,
    onMutate: async ({ itemId, quantity }) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.cart });
      const previous = queryClient.getQueryData<CartData>(queryKeys.cart);
      queryClient.setQueryData<CartData>(queryKeys.cart, (old) =>
        withCartItems(
          old,
          cartItems(old).map((item) =>
            item.id === itemId ? { ...item, quantity } : item,
          ),
        ),
      );
      return { previous };
    },
    onError: (_error, _variables, context) => {
      if (context?.previous) queryClient.setQueryData(queryKeys.cart, context.previous);
    },
    onSuccess: (data) => queryClient.setQueryData(queryKeys.cart, data),
  });
};

export const useRemoveCartItemMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (itemId: number) => (await api.delete(`/cart/items/${itemId}`)).data,
    onMutate: async (itemId) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.cart });
      const previous = queryClient.getQueryData<CartData>(queryKeys.cart);
      queryClient.setQueryData<CartData>(queryKeys.cart, (old) =>
        withCartItems(
          old,
          cartItems(old).filter((item) => item.id !== itemId),
        ),
      );
      return { previous };
    },
    onError: (_error, _variables, context) => {
      if (context?.previous) queryClient.setQueryData(queryKeys.cart, context.previous);
    },
    onSuccess: (data) => queryClient.setQueryData(queryKeys.cart, data),
  });
};

export const useCheckoutMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CheckoutPayload) => (await api.post("/checkout", payload)).data,
    // The backend clears the ordered cart. A buy-now cart is a throwaway
    // session, so only its own cache entry is dropped.
    onSuccess: (_data, variables) => {
      if (variables.buySession) {
        queryClient.removeQueries({
          queryKey: ["cart", "session", variables.buySession],
        });
        return;
      }
      queryClient.setQueryData(queryKeys.cart, { cart: { items: [] } });
    },
  });
};
