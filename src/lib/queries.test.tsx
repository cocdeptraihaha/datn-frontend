import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { Mock } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import api from "@/lib/api";
import customerApi from "@/lib/customerApi";
import { createTestQueryClient } from "@/test-utils";
import {
  adminRows,
  queryKeys,
  useAddCartItemMutation,
  useAdminInvalidate,
  useAdminListQuery,
  useAdminPrefetch,
  useCustomerOrdersQuery,
} from "./queries";

vi.mock("@/lib/api", () => ({
  default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() },
}));
vi.mock("@/lib/customerApi", () => ({ default: { get: vi.fn() } }));

const getRequest = api.get as unknown as Mock;
const postRequest = api.post as unknown as Mock;
const customerGet = customerApi.get as unknown as Mock;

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
    queryClient.setQueryData(queryKeys.cart, { cart: { items: [] } });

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
        cart: { items: Array<{ variant_id: number; quantity: number }> };
      }>(queryKeys.cart);
      expect(data?.cart.items).toHaveLength(1);
      expect(data?.cart.items[0]).toMatchObject({ variant_id: 5, quantity: 2 });
    });

    await act(async () => {
      resolvePost({ data: { cart: { items: [{ id: 99, variant_id: 5, quantity: 2 }] } } });
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    const data = queryClient.getQueryData<{ cart: { items: Array<{ id: number }> } }>(
      queryKeys.cart,
    );
    expect(data?.cart.items[0].id).toBe(99);
  });

  it("keeps the shopper cart untouched for a buy-now add", async () => {
    postRequest.mockResolvedValue({
      data: { session_id: "buynow_x", cart: { items: [] } },
    });

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false, gcTime: Infinity } },
    });
    const Wrapper = ({ children }: { children: React.ReactNode }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );
    const existing = {
      cart: {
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

  it("ignores sidebar routes without a prefetch mapping", () => {
    const { Wrapper } = makeWrapper();

    const { result } = renderHook(() => useAdminPrefetch(), { wrapper: Wrapper });

    act(() => result.current("/admin/unknown"));

    expect(getRequest).not.toHaveBeenCalled();
  });
});
