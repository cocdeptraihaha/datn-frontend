import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { Mock } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import api from "@/lib/api";
import { cartSessionKey, queryKeys } from "@/lib/query-keys";
import {
  resetCartCache,
  useAddCartItemMutation,
  useBuyNowCheckout,
  useRemoveCartItemMutation,
  useUpdateCartItemMutation,
} from "@/features/cart/queries";

vi.mock("@/lib/api", () => ({
  default: { post: vi.fn(), put: vi.fn(), delete: vi.fn() },
}));

const postRequest = api.post as unknown as Mock;
const putRequest = api.put as unknown as Mock;
const deleteRequest = api.delete as unknown as Mock;

const cartItem = (id: number, quantity: number, variantId = id) => ({
  id,
  variant_id: variantId,
  quantity,
  variant: {
    id: variantId,
    sku: `SKU-${id}`,
    price: 100000,
    stock_quantity: 9,
    product: { id, name: `Item ${id}`, slug: `item-${id}`, thumbnail: null },
  },
});

const cartWith = (...items: Array<ReturnType<typeof cartItem>>) => ({
  data: { items },
});

const deferred = <T,>() => {
  let resolve: (value: T | PromiseLike<T>) => void = () => {};
  let reject: (reason?: unknown) => void = () => {};
  const promise = new Promise<T>((nextResolve, nextReject) => {
    resolve = nextResolve;
    reject = nextReject;
  });
  return { promise, resolve, reject };
};

const shopperCart = () => cartWith(cartItem(1, 1));

const makeWrapper = () => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  const Wrapper = ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  return { queryClient, Wrapper };
};

describe("cart queries", () => {
  beforeEach(() => {
    postRequest.mockReset();
    putRequest.mockReset();
    deleteRequest.mockReset();
  });

  it("adds a cart row optimistically before the server responds", async () => {
    let resolvePost: (value: unknown) => void = () => {};
    postRequest.mockReturnValue(
      new Promise((resolve) => {
        resolvePost = resolve;
      }),
    );

    const { queryClient, Wrapper } = makeWrapper();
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

    const { queryClient, Wrapper } = makeWrapper();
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

    const { queryClient, Wrapper } = makeWrapper();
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

    expect(cartSession).toMatch(/^buynow_/);
    const seeded = queryClient.getQueryData<{
      data: {
        items: Array<{
          id: number;
          variant_id: number;
          quantity: number;
          variant: { price: number };
        }>;
      };
    }>(cartSessionKey(cartSession));
    expect(seeded?.data.items).toHaveLength(1);
    expect(seeded?.data.items[0]).toMatchObject({ variant_id: 7, quantity: 2 });
    expect(seeded?.data.items[0].id).toBeLessThan(0);
    expect(seeded?.data.items[0].variant.price).toBe(150000);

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

  it("rolls back an add to an existing row without duplicating it", async () => {
    const post = deferred<unknown>();
    postRequest.mockReturnValue(post.promise);

    const { queryClient, Wrapper } = makeWrapper();
    queryClient.setQueryData(queryKeys.cart, cartWith(cartItem(10, 1, 1)));

    const { result } = renderHook(() => useAddCartItemMutation(), { wrapper: Wrapper });

    let add: Promise<unknown> = Promise.resolve();
    await act(async () => {
      add = result.current.mutateAsync({
        variant_id: 1,
        quantity: 2,
        variant: {
          sku: "SKU-10",
          price: 100000,
          stock_quantity: 9,
          options_summary: null,
          product: { id: 10, name: "Item 10", slug: "item-10", thumbnail: null },
        },
      });
    });
    await waitFor(() => expect(postRequest).toHaveBeenCalledTimes(1));

    expect(
      (
        queryClient.getQueryData<{ data: { items: Array<{ id: number; quantity: number }> } }>(
          queryKeys.cart,
        )
      )?.data.items[0].quantity,
    ).toBe(3);

    await act(async () => {
      post.reject(new Error("rejected"));
      await add.catch(() => undefined);
    });

    const items = queryClient.getQueryData<{
      data: { items: Array<{ id: number; quantity: number }> };
    }>(queryKeys.cart)?.data.items;
    expect(items).toHaveLength(1);
    expect(items?.[0].id).toBe(10);
    expect(items?.[0].quantity).toBe(1);
  });

  it("keeps a successful edit on another row when a concurrent edit rolls back", async () => {
    const firstPut = deferred<unknown>();
    const secondPut = deferred<unknown>();
    putRequest.mockReturnValueOnce(firstPut.promise).mockReturnValueOnce(secondPut.promise);

    const { queryClient, Wrapper } = makeWrapper();
    queryClient.setQueryData(queryKeys.cart, cartWith(cartItem(1, 1), cartItem(2, 1)));

    const { result } = renderHook(() => useUpdateCartItemMutation(), { wrapper: Wrapper });

    let firstUpdate: Promise<unknown> = Promise.resolve();
    let secondUpdate: Promise<unknown> = Promise.resolve();
    await act(async () => {
      firstUpdate = result.current.mutateAsync({ itemId: 1, quantity: 2 });
    });
    await waitFor(() => expect(putRequest).toHaveBeenCalledTimes(1));
    await act(async () => {
      secondUpdate = result.current.mutateAsync({ itemId: 2, quantity: 5 });
    });
    await waitFor(() => expect(putRequest).toHaveBeenCalledTimes(2));

    await act(async () => {
      secondPut.resolve({ data: cartWith(cartItem(1, 1), cartItem(2, 5)) });
      await secondUpdate;
    });

    const optimistic = queryClient.getQueryData<{
      data: { items: Array<{ id: number; quantity: number }> };
    }>(queryKeys.cart);
    expect(optimistic?.data.items.find((item) => item.id === 1)?.quantity).toBe(2);
    expect(optimistic?.data.items.find((item) => item.id === 2)?.quantity).toBe(5);

    await act(async () => {
      firstPut.reject(new Error("rejected"));
      await expect(firstUpdate).rejects.toThrow("rejected");
    });

    const settled = queryClient.getQueryData<{
      data: { items: Array<{ id: number; quantity: number }> };
    }>(queryKeys.cart);
    expect(settled?.data.items.find((item) => item.id === 1)?.quantity).toBe(1);
    expect(settled?.data.items.find((item) => item.id === 2)?.quantity).toBe(5);
  });

  it("does not let a late response overwrite a newer successful row", async () => {
    const firstPut = deferred<unknown>();
    const secondPut = deferred<unknown>();
    putRequest.mockReturnValueOnce(firstPut.promise).mockReturnValueOnce(secondPut.promise);

    const { queryClient, Wrapper } = makeWrapper();
    queryClient.setQueryData(queryKeys.cart, cartWith(cartItem(1, 1), cartItem(2, 1)));

    const { result } = renderHook(() => useUpdateCartItemMutation(), { wrapper: Wrapper });

    let firstUpdate: Promise<unknown> = Promise.resolve();
    let secondUpdate: Promise<unknown> = Promise.resolve();
    await act(async () => {
      firstUpdate = result.current.mutateAsync({ itemId: 1, quantity: 2 });
    });
    await waitFor(() => expect(putRequest).toHaveBeenCalledTimes(1));
    await act(async () => {
      secondUpdate = result.current.mutateAsync({ itemId: 2, quantity: 5 });
    });
    await waitFor(() => expect(putRequest).toHaveBeenCalledTimes(2));

    await act(async () => {
      secondPut.resolve({ data: cartWith(cartItem(1, 1), cartItem(2, 5)) });
      await secondUpdate;
    });

    await act(async () => {
      firstPut.resolve({ data: cartWith(cartItem(1, 2), cartItem(2, 1)) });
      await firstUpdate;
    });

    const data = queryClient.getQueryData<{
      data: { items: Array<{ id: number; quantity: number }> };
    }>(queryKeys.cart);
    expect(data?.data.items.find((item) => item.id === 1)?.quantity).toBe(2);
    expect(data?.data.items.find((item) => item.id === 2)?.quantity).toBe(5);
  });

  it("does not resurrect a removed row from an older response", async () => {
    const updatePut = deferred<unknown>();
    const removeDelete = deferred<unknown>();
    putRequest.mockReturnValue(updatePut.promise);
    deleteRequest.mockReturnValue(removeDelete.promise);

    const { queryClient, Wrapper } = makeWrapper();
    queryClient.setQueryData(queryKeys.cart, cartWith(cartItem(1, 1), cartItem(2, 1)));

    const updateHook = renderHook(() => useUpdateCartItemMutation(), { wrapper: Wrapper });
    const removeHook = renderHook(() => useRemoveCartItemMutation(), { wrapper: Wrapper });

    let update: Promise<unknown> = Promise.resolve();
    let remove: Promise<unknown> = Promise.resolve();
    await act(async () => {
      update = updateHook.result.current.mutateAsync({ itemId: 2, quantity: 5 });
    });
    await waitFor(() => expect(putRequest).toHaveBeenCalledTimes(1));
    await act(async () => {
      remove = removeHook.result.current.mutateAsync(1);
    });
    await waitFor(() => expect(deleteRequest).toHaveBeenCalledTimes(1));

    await act(async () => {
      removeDelete.resolve({ data: cartWith(cartItem(2, 1)) });
      await remove;
    });
    expect(
      (
        queryClient.getQueryData<{ data: { items: Array<{ id: number }> } }>(queryKeys.cart)
      )?.data.items.map((item) => item.id),
    ).toEqual([2]);

    await act(async () => {
      updatePut.resolve({ data: cartWith(cartItem(1, 1), cartItem(2, 5)) });
      await update;
    });

    const items = queryClient.getQueryData<{
      data: { items: Array<{ id: number; quantity: number }> };
    }>(queryKeys.cart)?.data.items;
    expect(items?.map((item) => item.id)).toEqual([2]);
    expect(items?.[0].quantity).toBe(5);
  });

  it("skips the optimistic write when the cart resets during cancellation", async () => {
    const cancellation = deferred<unknown>();
    const { queryClient, Wrapper } = makeWrapper();
    queryClient.setQueryData(queryKeys.cart, shopperCart());

    const cancelSpy = vi
      .spyOn(queryClient, "cancelQueries")
      .mockReturnValue(
        cancellation.promise as unknown as ReturnType<QueryClient["cancelQueries"]>,
      );
    putRequest.mockResolvedValue({ data: { data: { items: [] } } });

    const { result } = renderHook(() => useUpdateCartItemMutation(), { wrapper: Wrapper });

    let update: Promise<unknown> = Promise.resolve();
    await act(async () => {
      update = result.current.mutateAsync({ itemId: 1, quantity: 4 });
    });
    await waitFor(() => expect(cancelSpy).toHaveBeenCalled());

    resetCartCache(queryClient);
    expect(queryClient.getQueryData(queryKeys.cart)).toBeUndefined();

    await act(async () => {
      cancellation.resolve(undefined);
      await update;
    });

    expect(queryClient.getQueryData(queryKeys.cart)).toBeUndefined();
    cancelSpy.mockRestore();
  });

  it("scopes a reset to the QueryClient that owns the cart", async () => {
    const firstClient = makeWrapper();
    const secondClient = makeWrapper();
    firstClient.queryClient.setQueryData(queryKeys.cart, shopperCart());
    secondClient.queryClient.setQueryData(queryKeys.cart, shopperCart());

    const put = deferred<unknown>();
    putRequest.mockReturnValue(put.promise);

    const { result } = renderHook(() => useUpdateCartItemMutation(), {
      wrapper: secondClient.Wrapper,
    });

    let update: Promise<unknown> = Promise.resolve();
    await act(async () => {
      update = result.current.mutateAsync({ itemId: 1, quantity: 2 });
    });
    await waitFor(() => expect(putRequest).toHaveBeenCalledTimes(1));

    resetCartCache(firstClient.queryClient);

    await act(async () => {
      put.resolve({ data: cartWith(cartItem(1, 7)) });
      await update;
    });

    const data = secondClient.queryClient.getQueryData<{
      data: { items: Array<{ id: number; quantity: number }> };
    }>(queryKeys.cart);
    expect(data?.data.items[0].quantity).toBe(7);
    expect(firstClient.queryClient.getQueryData(queryKeys.cart)).toBeUndefined();
  });

  it("restores the original row after duplicate rapid edits both fail", async () => {
    const firstPut = deferred<unknown>();
    const secondPut = deferred<unknown>();
    putRequest.mockReturnValueOnce(firstPut.promise).mockReturnValueOnce(secondPut.promise);

    const { queryClient, Wrapper } = makeWrapper();
    queryClient.setQueryData(queryKeys.cart, shopperCart());

    const { result } = renderHook(() => useUpdateCartItemMutation(), { wrapper: Wrapper });

    let firstUpdate: Promise<unknown> = Promise.resolve();
    let secondUpdate: Promise<unknown> = Promise.resolve();
    await act(async () => {
      firstUpdate = result.current.mutateAsync({ itemId: 1, quantity: 2 });
    });
    await waitFor(() => expect(putRequest).toHaveBeenCalledTimes(1));
    await act(async () => {
      secondUpdate = result.current.mutateAsync({ itemId: 1, quantity: 3 });
    });
    await waitFor(() => expect(putRequest).toHaveBeenCalledTimes(2));

    await act(async () => {
      firstPut.reject(new Error("first"));
      await firstUpdate.catch(() => undefined);
    });
    expect(
      (
        queryClient.getQueryData<{ data: { items: Array<{ quantity: number }> } }>(
          queryKeys.cart,
        )
      )?.data.items[0].quantity,
    ).toBe(3);

    await act(async () => {
      secondPut.reject(new Error("second"));
      await secondUpdate.catch(() => undefined);
    });
    expect(
      (
        queryClient.getQueryData<{ data: { items: Array<{ quantity: number }> } }>(
          queryKeys.cart,
        )
      )?.data.items[0].quantity,
    ).toBe(1);
  });

  it("rolls back an optimistic quantity update when the server rejects stock with 422", async () => {
    putRequest.mockRejectedValue(Object.assign(new Error("rejected"), {response: {status: 422}}));

    const { queryClient, Wrapper } = makeWrapper();
    const existing = shopperCart();
    queryClient.setQueryData(queryKeys.cart, existing);

    const { result } = renderHook(() => useUpdateCartItemMutation(), { wrapper: Wrapper });

    await act(async () => {
      await expect(
        result.current.mutateAsync({ itemId: 1, quantity: 5 }),
      ).rejects.toThrow("rejected");
    });

    expect(queryClient.getQueryData(queryKeys.cart)).toEqual(existing);
    expect(
      (
        queryClient.getQueryData<{ data: { items: Array<{ quantity: number }> } }>(
          queryKeys.cart,
        )
      )?.data.items[0].quantity,
    ).toBe(1);
  });

  it("rolls back an optimistic remove when the server rejects", async () => {
    deleteRequest.mockRejectedValue(new Error("rejected"));

    const { queryClient, Wrapper } = makeWrapper();
    const existing = shopperCart();
    queryClient.setQueryData(queryKeys.cart, existing);

    const { result } = renderHook(() => useRemoveCartItemMutation(), { wrapper: Wrapper });

    await act(async () => {
      await expect(result.current.mutateAsync(1)).rejects.toThrow("rejected");
    });

    expect(queryClient.getQueryData(queryKeys.cart)).toEqual(existing);
  });

  it("ignores a cart write that settles after the cart cache resets", async () => {
    let resolvePut: (value: unknown) => void = () => {};
    putRequest.mockReturnValue(
      new Promise((resolve) => {
        resolvePut = resolve;
      }),
    );

    const { queryClient, Wrapper } = makeWrapper();
    queryClient.setQueryData(queryKeys.cart, shopperCart());
    queryClient.setQueryData(cartSessionKey("buynow_old"), {
      data: { items: [{ id: -1, variant_id: 9, quantity: 1 }] },
    });

    const { result } = renderHook(() => useUpdateCartItemMutation(), { wrapper: Wrapper });

    act(() => {
      result.current.mutate({ itemId: 1, quantity: 4 });
    });
    await waitFor(() => expect(putRequest).toHaveBeenCalledTimes(1));

    act(() => {
      resetCartCache(queryClient);
    });

    await act(async () => {
      resolvePut({ data: { data: { items: [{ id: 1, variant_id: 1, quantity: 4 }] } } });
    });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(queryClient.getQueryData(queryKeys.cart)).toBeUndefined();
    expect(queryClient.getQueryData(cartSessionKey("buynow_old"))).toBeUndefined();
  });
});
