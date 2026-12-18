"use client";

import { useCallback } from "react";
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { isAxiosError } from "axios";
import api from "@/lib/api";
import { unwrapData, unwrapList } from "@/lib/apiEnvelope";
import { useAdminAccess } from "@/components/admin/AdminAccessProvider";
import customerApi, { getCustomerToken } from "@/lib/customerApi";
import { fetchProvinces, fetchWards } from "@/lib/provinces";
import { fetchSitePages } from "@/page-builder/services/site-pages";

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

export const adminListQueryOptions = (resource: string, params?: ListParams) => ({
  queryKey: queryKeys.adminList(resource, params),
  queryFn: async () => (await api.get(`/admin/${resource}`, { params })).data,
});

export const adminDashboardQueryOptions = (tenantId: string | null) => ({
  queryKey: [...queryKeys.adminDashboard, tenantId] as const,
  queryFn: async () =>
    (
      await api.get("/admin/dashboard", {
        headers: tenantId ? { "X-Tenant-Id": tenantId } : undefined,
      })
    ).data,
  enabled: Boolean(tenantId),
});

export const sitePagesQueryOptions = {
  queryKey: queryKeys.adminList("site-pages"),
  queryFn: () => fetchSitePages(),
};

export const useAdminListQuery = (resource: string, params?: ListParams, enabled = true) =>
  useQuery({
    ...adminListQueryOptions(resource, params),
    enabled,
    placeholderData: keepPreviousData,
  });

export type AdminPageInfo = {
  page: number;
  lastPage: number;
  perPage: number;
  total: number;
};

export const adminPageInfo = (data: unknown): AdminPageInfo | null => {
  const payload = data as
    | {
        current_page?: number;
        last_page?: number;
        per_page?: number;
        total?: number;
        meta?: {
          current_page?: number;
          last_page?: number;
          per_page?: number;
          total?: number;
        };
      }
    | null
    | undefined;
  const source = payload?.meta ?? payload;
  if (!source || typeof source.current_page !== "number" || typeof source.last_page !== "number") {
    return null;
  }
  return {
    page: source.current_page,
    lastPage: source.last_page,
    perPage: source.per_page ?? 0,
    total: source.total ?? 0,
  };
};

export const useAdminPrefetch = () => {
  const queryClient = useQueryClient();
  const { tenantId } = useAdminAccess();
  return useCallback(
    (href: string) => {
      switch (href) {
        case "/admin":
          void queryClient.prefetchQuery(adminDashboardQueryOptions(tenantId));
          return;
        case "/admin/online-store/pages":
          void queryClient.prefetchQuery(sitePagesQueryOptions);
          return;
        case "/admin/variant-attributes":
          void queryClient.prefetchQuery(adminListQueryOptions("attributes"));
          return;
        case "/admin/orders":
        case "/admin/customers":
        case "/admin/categories":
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
    [queryClient, tenantId],
  );
};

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

export const adminRows = <T,>(data: unknown): T[] => {
  const rows = (data as { data?: unknown } | undefined)?.data ?? data;
  return Array.isArray(rows) ? (rows as T[]) : [];
};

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

export const cartSessionKey = (cartSession: string) => ["cart", "session", cartSession] as const;

export const useCartQuery = (enabled = true, cartSession?: string) =>
  useQuery({
    queryKey: cartSession ? cartSessionKey(cartSession) : queryKeys.cart,
    queryFn: async () =>
      (
        await api.get(
          "/cart",
          cartSession ? { headers: { "X-Cart-Session": cartSession } } : undefined,
        )
      ).data,
    enabled,
    ...(cartSession ? { staleTime: Number.POSITIVE_INFINITY } : {}),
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

type CartData = { data?: { items?: CartItemLike[] } } | undefined;

export interface AddCartItemInput {
  variant_id: number;
  quantity: number;
  variant?: Omit<CartItemLike["variant"], "id"> & { id?: number };
  cartSession?: string;
}

const cartItems = (data: CartData): CartItemLike[] => unwrapData<{ items?: CartItemLike[] }>(data)?.items ?? [];

const withCartItems = (data: CartData, items: CartItemLike[]): CartData => ({
  ...(data ?? {}),
  data: { ...unwrapData<{ items?: CartItemLike[] }>(data), items },
});

export const optimisticCartItemId = () => -Date.now();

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
              id: optimisticCartItemId(),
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
      if (variables.cartSession) {
        queryClient.setQueryData(cartSessionKey(variables.cartSession), {
          meta: { session_id: variables.cartSession },
          data: { items: [] },
        });
        return;
      }
      if (context?.previous) {
        queryClient.setQueryData(queryKeys.cart, context.previous);
      }
    },
    onSuccess: (data, variables) => {
      // The server response (real item ids, current prices) replaces the seeded
      // buy-now cart so the checkout re-renders with authoritative numbers.
      queryClient.setQueryData(
        variables.cartSession ? cartSessionKey(variables.cartSession) : queryKeys.cart,
        data,
      );
    },
  });
};

export type BuyNowItemInput = Omit<AddCartItemInput, "cartSession">;

export const newBuyNowSession = () =>
  `buynow_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;

export const useBuyNowCheckout = () => {
  const queryClient = useQueryClient();
  const { mutate } = useAddCartItemMutation();

  return useCallback(
    (
      { variant_id, quantity, variant }: BuyNowItemInput,
      { onError }: { onError?: (error: Error) => void } = {},
    ) => {
      const cartSession = newBuyNowSession();

      queryClient.setQueryData(cartSessionKey(cartSession), {
        meta: { session_id: cartSession },
        data: {
          items: [
            {
              id: optimisticCartItemId(),
              variant_id,
              quantity,
              variant: { ...variant, id: variant_id },
            },
          ],
        },
      });

      mutate({ variant_id, quantity, variant, cartSession }, { onError });

      return cartSession;
    },
    [queryClient, mutate],
  );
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
