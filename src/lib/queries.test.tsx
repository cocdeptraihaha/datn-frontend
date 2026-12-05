import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { Mock } from "vitest";
import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import api from "@/lib/api";
import customerApi, { getCustomerToken } from "@/lib/customerApi";
import { createTestQueryClient } from "@/test-utils";
import {
  adminPageInfo,
  adminRows,
  cartSessionKey,
  queryKeys,
  useAddCartItemMutation,
  useBuyNowCheckout,
  useAdminInvalidate,
  useAdminListQuery,
  useAdminPrefetch,
  useCustomerOrdersQuery,
  useCheckoutMutation,
  sitePagesQueryOptions,
} from "./queries";

vi.mock("@/lib/api", () => ({
  default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() },
}));
vi.mock("@/lib/customerApi", () => ({
  default: { get: vi.fn(), post: vi.fn() },
  getCustomerToken: vi.fn(),
}));
// useAdminPrefetch reads the selected shop; stub the provider for unit tests.
vi.mock("@/components/admin/AdminAccessProvider", () => ({
  useAdminAccess: () => ({ tenantId: "tenant-test" }),
}));

const getRequest = api.get as unknown as Mock;
const postRequest = api.post as unknown as Mock;
const customerGet = customerApi.get as unknown as Mock;
const customerPost = customerApi.post as unknown as Mock;
const getCustomerTokenMock = getCustomerToken as unknown as Mock;

const makeWrapper = () => {
  const queryClient = createTestQueryClient();
  const Wrapper = ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  return { queryClient, Wrapper };
};

describe("queries", () => {
  beforeEach(() => {
    getRequest.mockReset();
    postRequest.mockReset();
    customerGet.mockReset();
    customerPost.mockReset();
  });

  it("builds stable query keys per resource and param set", () => {
    expect(queryKeys.adminList("products")).toEqual(["admin", "products", {}]);
    expect(queryKeys.adminList("products", { page: 2 })).toEqual([
      "admin",
      "products",
      { page: 2 },
    ]);
    expect(queryKeys.product(5)).toEqual(["products", "5"]);
    expect(queryKeys.customerOrders).toEqual(["customer", "orders"]);
  });

  it("normalizes admin list responses from arrays or { data }", () => {
    expect(adminRows([1, 2])).toEqual([1, 2]);
    expect(adminRows({ data: [1] })).toEqual([1]);
    expect(adminRows(undefined)).toEqual([]);
    expect(adminRows({ data: "nope" })).toEqual([]);
  });

  it("reads pagination metadata from a paginator or a meta envelope", () => {
    expect(
      adminPageInfo({ data: [], current_page: 2, last_page: 5, per_page: 20, total: 94 }),
    ).toEqual({ page: 2, lastPage: 5, perPage: 20, total: 94 });
    expect(
      adminPageInfo({
        data: [],
        meta: { current_page: 1, last_page: 3, per_page: 15, total: 40 },
      }),
    ).toEqual({ page: 1, lastPage: 3, perPage: 15, total: 40 });
    expect(adminPageInfo({ data: [1] })).toBeNull();
    expect(adminPageInfo(undefined)).toBeNull();
  });

  it("loads an admin list through the shared api client", async () => {
    getRequest.mockResolvedValue({ data: { data: [{ id: 1 }] } });
    const { Wrapper } = makeWrapper();

    const { result } = renderHook(() => useAdminListQuery("products"), {
      wrapper: Wrapper,
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(getRequest).toHaveBeenCalledWith("/admin/products", { params: undefined });
    expect(result.current.data).toEqual({ data: [{ id: 1 }] });
  });

  it("does not fetch a disabled admin query", async () => {
    const { Wrapper } = makeWrapper();

    const { result } = renderHook(
      () => useAdminListQuery("staff", undefined, false),
      { wrapper: Wrapper },
    );

    expect(result.current.fetchStatus).toBe("idle");
    expect(getRequest).not.toHaveBeenCalled();
  });

  it("unwraps customer order history", async () => {
    customerGet.mockResolvedValue({ data: { data: [{ id: 9 }] } });
    const { Wrapper } = makeWrapper();

    const { result } = renderHook(() => useCustomerOrdersQuery(), {
      wrapper: Wrapper,
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(customerGet).toHaveBeenCalledWith("/customer/orders");
    expect(result.current.data).toEqual([{ id: 9 }]);
  });

  it("checks out through the customer client and refreshes order history", async () => {
    postRequest.mockClear();
    getCustomerTokenMock.mockReturnValue("customer-token");
    customerPost.mockResolvedValue({ data: { order_number: "ORD-1" } });
    const { queryClient, Wrapper } = makeWrapper();
    queryClient.setQueryData(queryKeys.customerOrders, [{ id: 1 }]);

    const { result } = renderHook(() => useCheckoutMutation(), { wrapper: Wrapper });

    await act(async () => {
      await result.current.mutateAsync({
        session_id: "session-1",
        customer_name: "Khach",
        customer_phone: "0900000000",
        customer_email: "khach@example.test",
        shipping_address: { address: "1 Duong" },
        payment_method: "cod",
        notes: "",
        couponCode: null,
        quoteToken: null,
        idempotencyKey: "key-1",
      });
    });

    expect(customerPost).toHaveBeenCalledWith(
      "/checkout",
      expect.objectContaining({ session_id: "session-1" }),
      { headers: { "Idempotency-Key": "key-1" } },
    );
    expect(postRequest).not.toHaveBeenCalled();
    await waitFor(() =>
      expect(queryClient.getQueryState(queryKeys.customerOrders)?.isInvalidated).toBe(true),
    );

    getCustomerTokenMock.mockReturnValue(undefined);
  });

  it("adds a cart row optimistically before the server responds", async () => {
    let resolvePost: (value: unknown) => void = () => {};
    postRequest.mockReturnValue(
      new Promise((resolve) => {
        resolvePost = resolve;
      }),
    );

    // Keep the unobserved cart entry alive for the duration of the assertion.
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false, gcTime: Infinity } },
    });
    const Wrapper = ({ children }: { children: React.ReactNode }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );
    queryClient.setQueryData(queryKeys.cart, { data: { items: [] } });

    const { result } = renderHook(() => useAddCartItemMutation(), { wrapper: Wrapper });

    act(() => {
      result.current.mutate({
        variant_id: 5,
        quantity: 2,
        variant: {
          sku: "SKU-5",
          price: 100000,
          stock_quantity: 10,
          options_summary: null,
          product: { id: 1, name: "Sản phẩm", slug: "san-pham", thumbnail: null },
        },
      });
    });

    await waitFor(() => {
      const data = queryClient.getQueryData<{
        data: { items: Array<{ variant_id: number; quantity: number }> };
      }>(queryKeys.cart);
      expect(data?.data.items).toHaveLength(1);
      expect(data?.data.items[0]).toMatchObject({ variant_id: 5, quantity: 2 });
    });

    await act(async () => {
      resolvePost({ data: { data: { items: [{ id: 99, variant_id: 5, quantity: 2 }] } } });
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    const data = queryClient.getQueryData<{ data: { items: Array<{ id: number }> } }>(
      queryKeys.cart,
    );
    expect(data?.data.items[0].id).toBe(99);
  });

  it("keeps the shopper cart untouched for a buy-now add", async () => {
    postRequest.mockResolvedValue({
      data: { meta: { session_id: "buynow_x" }, data: { items: [] } },
    });

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false, gcTime: Infinity } },
    });
    const Wrapper = ({ children }: { children: React.ReactNode }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );
    const existing = {
      data: {
        items: [
          {
            id: 1,
            variant_id: 1,
            quantity: 1,
            variant: {
              id: 1,
              sku: "A",
              price: 1,
              stock_quantity: 9,
              product: { id: 1, name: "A", slug: "a", thumbnail: null },
            },
          },
        ],
      },
    };
    queryClient.setQueryData(queryKeys.cart, existing);

    const { result } = renderHook(() => useAddCartItemMutation(), { wrapper: Wrapper });

    await act(async () => {
      await result.current.mutateAsync({
        variant_id: 9,
        quantity: 1,
        cartSession: "buynow_x",
        variant: {
          sku: "B",
          price: 2,
          stock_quantity: 5,
          options_summary: null,
          product: { id: 2, name: "B", slug: "b", thumbnail: null },
        },
      });
    });

    expect(postRequest).toHaveBeenCalledWith(
      "/cart/items",
      { variant_id: 9, quantity: 1 },
      { headers: { "X-Cart-Session": "buynow_x" } },
    );
    expect(queryClient.getQueryData(queryKeys.cart)).toEqual(existing);
    // The checkout's seeded row is replaced by the server cart, so the price
    // shown there comes from the backend once the add settles.
    expect(queryClient.getQueryData(cartSessionKey("buynow_x"))).toEqual({
      meta: { session_id: "buynow_x" },
      data: { items: [] },
    });
  });

  it("returns a buy-now session already seeded for the checkout page", async () => {
    let resolvePost: (value: unknown) => void = () => {};
    postRequest.mockReturnValue(
      new Promise((resolve) => {
        resolvePost = resolve;
      }),
    );

    // Keep the unobserved checkout entry alive for the duration of the test.
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false, gcTime: Infinity } },
    });
    const Wrapper = ({ children }: { children: React.ReactNode }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );
    const { result } = renderHook(() => useBuyNowCheckout(), { wrapper: Wrapper });

    let cartSession = "";
    act(() => {
      cartSession = result.current({
        variant_id: 7,
        quantity: 2,
        variant: {
          sku: "C",
          price: 150000,
          stock_quantity: 4,
          options_summary: null,
          product: { id: 3, name: "C", slug: "c", thumbnail: null },
        },
      });
    });

    // The checkout can navigate (and paint) before the request finishes.
    expect(cartSession).toMatch(/^buynow_/);
    const seeded = queryClient.getQueryData<{
      data: { items: Array<{ id: number; variant_id: number; quantity: number; variant: { price: number } }> };
    }>(cartSessionKey(cartSession));
    expect(seeded?.data.items).toHaveLength(1);
    expect(seeded?.data.items[0]).toMatchObject({ variant_id: 7, quantity: 2 });
    expect(seeded?.data.items[0].id).toBeLessThan(0);
    expect(seeded?.data.items[0].variant.price).toBe(150000);

    // The server response replaces the seeded row with authoritative numbers.
    await act(async () => {
      resolvePost({
        data: {
          meta: { session_id: cartSession },
          data: { items: [{ id: 42, variant_id: 7, quantity: 2, variant: { price: 140000 } }] },
        },
      });
    });

    await waitFor(() => {
      const data = queryClient.getQueryData<{
        data: { items: Array<{ id: number; variant: { price: number } }> };
      }>(cartSessionKey(cartSession));
      expect(data?.data.items[0].id).toBe(42);
      expect(data?.data.items[0].variant.price).toBe(140000);
    });
  });

  it("invalidates an admin resource and optionally its storefront keys", () => {
    const { Wrapper, queryClient } = makeWrapper();
    const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

    const { result } = renderHook(() => useAdminInvalidate(), { wrapper: Wrapper });

    act(() => result.current("products", true));

    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: ["admin", "products"],
    });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ["products"] });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ["categories"] });
  });

  it("prefetches the cache entry for a hovered sidebar route", async () => {
    getRequest.mockResolvedValue({ data: { data: [{ id: 1 }] } });
    const { Wrapper, queryClient } = makeWrapper();

    const { result } = renderHook(() => useAdminPrefetch(), { wrapper: Wrapper });

    act(() => result.current("/admin/categories"));

    await waitFor(() =>
      expect(getRequest).toHaveBeenCalledWith("/admin/categories", {
        params: undefined,
      }),
    );
    await waitFor(() =>
      expect(queryClient.getQueryData(["admin", "categories", {}])).toEqual({
        data: [{ id: 1 }],
      }),
    );
  });

  it("reads the site pages list from the data envelope, not a pages key", async () => {
    getRequest.mockResolvedValue({
      data: { data: [{ slug: "about", title: "Giới thiệu", draft_version: 1 }] },
    });
    const { Wrapper } = makeWrapper();

    const { result } = renderHook(
      () => useQuery({ ...sitePagesQueryOptions, enabled: true }),
      { wrapper: Wrapper },
    );

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(getRequest).toHaveBeenCalledWith("/admin/site-pages");
    expect(result.current.data).toEqual([
      { slug: "about", title: "Giới thiệu", draft_version: 1 },
    ]);
  });

  it("ignores sidebar routes without a prefetch mapping", () => {
    const { Wrapper } = makeWrapper();

    const { result } = renderHook(() => useAdminPrefetch(), { wrapper: Wrapper });

    act(() => result.current("/admin/unknown"));

    expect(getRequest).not.toHaveBeenCalled();
  });
});
