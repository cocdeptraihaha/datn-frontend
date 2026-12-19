import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useCartLineActions } from "@/features/storefront/cart/use-cart-line-actions";

const mutations = vi.hoisted(() => ({
  update: vi.fn(),
  remove: vi.fn(),
}));

vi.mock("@/features/cart/queries", () => ({
  useUpdateCartItemMutation: () => ({ mutateAsync: mutations.update }),
  useRemoveCartItemMutation: () => ({ mutateAsync: mutations.remove }),
}));

const deferred = () => {
  let resolve: () => void = () => {};
  const promise = new Promise<void>((next) => {
    resolve = next;
  });
  return { promise, resolve };
};

describe("useCartLineActions", () => {
  beforeEach(() => {
    mutations.update.mockReset();
    mutations.remove.mockReset();
  });

  afterEach(cleanup);

  it("tracks rapid edits per line until each request settles", async () => {
    const first = deferred();
    const second = deferred();
    mutations.update.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);

    const onError = vi.fn();
    const { result } = renderHook(() =>
      useCartLineActions({ blocked: false, onBlocked: vi.fn(), onError }),
    );

    let firstUpdate: Promise<void> = Promise.resolve();
    let secondUpdate: Promise<void> = Promise.resolve();
    act(() => {
      firstUpdate = result.current.updateQuantity(1, 2);
      secondUpdate = result.current.updateQuantity(2, 5);
    });

    expect(result.current.isUpdating(1)).toBe(true);
    expect(result.current.isUpdating(2)).toBe(true);

    await act(async () => {
      first.resolve();
      await firstUpdate;
    });
    expect(result.current.isUpdating(1)).toBe(false);
    expect(result.current.isUpdating(2)).toBe(true);

    await act(async () => {
      second.resolve();
      await secondUpdate;
    });
    expect(result.current.isUpdating(2)).toBe(false);
    expect(mutations.update).toHaveBeenNthCalledWith(1, { itemId: 1, quantity: 2 });
    expect(mutations.update).toHaveBeenNthCalledWith(2, { itemId: 2, quantity: 5 });
    expect(onError).not.toHaveBeenCalled();
  });

  it("ignores duplicate rapid actions on the same line until it settles", async () => {
    const first = deferred();
    mutations.update.mockReturnValueOnce(first.promise).mockResolvedValueOnce(undefined);

    const { result } = renderHook(() =>
      useCartLineActions({ blocked: false, onBlocked: vi.fn(), onError: vi.fn() }),
    );

    let firstUpdate: Promise<void> = Promise.resolve();
    act(() => {
      firstUpdate = result.current.updateQuantity(1, 2);
      void result.current.updateQuantity(1, 3);
    });

    expect(mutations.update).toHaveBeenCalledTimes(1);
    expect(mutations.update).toHaveBeenCalledWith({ itemId: 1, quantity: 2 });
    expect(result.current.isUpdating(1)).toBe(true);

    await act(async () => {
      first.resolve();
      await firstUpdate;
    });
    expect(result.current.isUpdating(1)).toBe(false);

    let nextUpdate: Promise<void> = Promise.resolve();
    act(() => {
      nextUpdate = result.current.updateQuantity(1, 4);
    });
    await act(async () => {
      await nextUpdate;
    });

    expect(mutations.update).toHaveBeenCalledTimes(2);
    expect(mutations.update).toHaveBeenLastCalledWith({ itemId: 1, quantity: 4 });
  });

  it("reports failures and clears the pending line", async () => {
    mutations.update.mockRejectedValue(new Error("update failed"));
    mutations.remove.mockRejectedValue(new Error("remove failed"));

    const onError = vi.fn();
    const { result } = renderHook(() =>
      useCartLineActions({ blocked: false, onBlocked: vi.fn(), onError }),
    );

    await act(async () => {
      await result.current.updateQuantity(3, 1);
    });
    await act(async () => {
      await result.current.removeItem(4);
    });

    expect(onError).toHaveBeenCalledWith("update", expect.any(Error));
    expect(onError).toHaveBeenCalledWith("remove", expect.any(Error));
    expect(result.current.isUpdating(3)).toBe(false);
    expect(result.current.isUpdating(4)).toBe(false);
  });

  it("blocks writes while the shop is suspended", async () => {
    const onBlocked = vi.fn();
    const { result } = renderHook(() =>
      useCartLineActions({ blocked: true, onBlocked, onError: vi.fn() }),
    );

    await act(async () => {
      await result.current.updateQuantity(1, 2);
      await result.current.removeItem(1);
    });

    expect(onBlocked).toHaveBeenCalledTimes(2);
    expect(mutations.update).not.toHaveBeenCalled();
    expect(mutations.remove).not.toHaveBeenCalled();
  });

  it("ignores a quantity below one", async () => {
    const { result } = renderHook(() =>
      useCartLineActions({ blocked: false, onBlocked: vi.fn(), onError: vi.fn() }),
    );

    await act(async () => {
      await result.current.updateQuantity(1, 0);
    });

    await waitFor(() => expect(mutations.update).not.toHaveBeenCalled());
  });
});
