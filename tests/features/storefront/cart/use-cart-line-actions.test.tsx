import { act, cleanup, renderHook } from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import api from "@/lib/api";
import { cartSessionKey, queryKeys } from "@/lib/query-keys";
import { resetCartCache, useCartQuery } from "@/features/cart/queries";
import { CART_QUANTITY_DELAY } from "@/features/cart/quantity-edits";
import { useCartLineActions } from "@/features/storefront/cart/use-cart-line-actions";
import { createTestQueryClient } from "../../../support/test-utils";

vi.mock("@/lib/api", () => ({ default: { put: vi.fn(), get: vi.fn(), delete: vi.fn() } }));

const row = (id: number, quantity = 2, stock = 10) => ({
  id, variant_id: id + 10, quantity,
  variant: { id: id + 10, price: 100, sku: String(id), stock_quantity: stock,
    product: { id: 50, name: "Cùng sản phẩm", slug: "sp" } },
});
const put = vi.mocked(api.put);
const click = (fn: () => void) => act(fn);
const tick = (ms = CART_QUANTITY_DELAY) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });

function setup(blocked = false) {
  const client = createTestQueryClient();
  const start = { data: { items: [row(1), row(2)] } };
  client.setQueryData(queryKeys.cart, start);
  vi.mocked(api.get).mockResolvedValue({ data: start });
  const error = vi.fn();
  const denied = vi.fn();
  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  const view = renderHook(() => {
    const cart = useCartQuery(false);
    const actions = useCartLineActions({ blocked, onBlocked: denied, onError: error });
    return { ...actions, cart };
  }, { wrapper });
  return { ...view, client, wrapper, error, denied };
}

describe("debounced storefront cart quantity", () => {
  beforeEach(() => { vi.useFakeTimers(); vi.resetAllMocks(); localStorage.clear(); });
  afterEach(() => { cleanup(); vi.useRealTimers(); localStorage.clear(); });

  it("shows the final quantity immediately and sends one trailing PUT for rapid +/-", async () => {
    const { result } = setup();
    put.mockResolvedValue({ data: { data: { items: [row(1, 3), row(2)] } } });
    click(() => {
      result.current.changeQuantity(row(1), 1);
      result.current.changeQuantity(row(1), 1);
      result.current.changeQuantity(row(1), -1);
    });
    expect(result.current.cart.data.data.items[0].quantity).toBe(3);
    expect(result.current.cart.syncingQuantity).toBe(true);
    await tick(CART_QUANTITY_DELAY - 1);
    expect(put).not.toHaveBeenCalled();
    await tick(1);
    expect(put).toHaveBeenCalledTimes(1);
    expect(put).toHaveBeenCalledWith("/cart/items/1", { quantity: 3 });
    expect(result.current.cart.syncingQuantity).toBe(false);
  });

  it("keeps per-variant timers independent, resetting only the edited row", async () => {
    const { result } = setup();
    put.mockResolvedValue({ data: { data: { items: [row(1, 4), row(2, 3)] } } });
    click(() => { result.current.changeQuantity(row(1), 1); result.current.changeQuantity(row(2), 1); });
    await tick(100);
    click(() => result.current.changeQuantity(row(1), 1));
    await tick(CART_QUANTITY_DELAY - 100);
    expect(put).toHaveBeenCalledTimes(1);
    expect(put).toHaveBeenCalledWith("/cart/items/2", { quantity: 3 });
    await tick(100);
    expect(put).toHaveBeenCalledTimes(2);
    expect(put).toHaveBeenLastCalledWith("/cart/items/1", { quantity: 4 });
  });

  it("serializes a second burst behind an in-flight PUT without reverting the displayed quantity", async () => {
    const { result } = setup();
    let resolveFirst!: (value: unknown) => void;
    put.mockImplementationOnce(() => new Promise(r => { resolveFirst = r; }));
    put.mockResolvedValueOnce({ data: { data: { items: [row(1, 5), row(2)] } } });
    click(() => result.current.changeQuantity(row(1), 1));
    await tick();
    click(() => { result.current.changeQuantity(row(1), 1); result.current.changeQuantity(row(1), 1); });
    await tick();
    expect(put).toHaveBeenCalledTimes(1);
    expect(result.current.cart.data.data.items[0].quantity).toBe(5);
    await act(async () => { resolveFirst({ data: { data: { items: [row(1, 3), row(2)] } } }); });
    await tick(0);
    expect(put).toHaveBeenCalledTimes(2);
    expect(put).toHaveBeenLastCalledWith("/cart/items/1", { quantity: 5 });
    expect(result.current.cart.data.data.items[0].quantity).toBe(5);
  });

  it("drops net-zero changes; clamps at stock and minimum, with old overstock still recoverable", async () => {
    const { result } = setup();
    click(() => {
      result.current.changeQuantity(row(1), 1);
      result.current.changeQuantity(row(1), -1);
      result.current.changeQuantity(row(2, 1), -1);
      result.current.changeQuantity(row(2, 2, 2), 1);
      result.current.changeQuantity(row(2, 2, 0), -1);
    });
    await tick();
    expect(put).not.toHaveBeenCalled();
    click(() => result.current.changeQuantity(row(1, 12, 4), -1));
    await tick();
    expect(put).toHaveBeenCalledWith("/cart/items/1", { quantity: 4 });
  });

  it("restores the confirmed quantity on failure, reports an error and marks the cart stale", async () => {
    const { result, client, error } = setup();
    const denied = new Error("Tồn kho đã thay đổi");
    put.mockRejectedValue(denied);
    click(() => result.current.changeQuantity(row(1), 1));
    await tick();
    expect(result.current.cart.data.data.items[0].quantity).toBe(2);
    expect(result.current.isSaving(1)).toBe(false);
    expect(error).toHaveBeenCalledWith("update", denied);
    expect(client.getQueryState(queryKeys.cart)?.isInvalidated).toBe(true);
  });

  it("preserves unsent intent after SPA navigation and blocks normal checkout but not Buy Now", async () => {
    const { result, unmount, wrapper, client } = setup();
    client.setQueryData(cartSessionKey("buy-now"), { data: { items: [row(1, 1)] } });
    put.mockResolvedValue({ data: { data: { items: [row(1, 3), row(2)] } } });
    click(() => result.current.changeQuantity(row(1), 1));
    unmount();
    const checkout = renderHook(() => ({ normal: useCartQuery(false), buy: useCartQuery(false, "buy-now") }), { wrapper });
    expect(checkout.result.current.normal.syncingQuantity).toBe(true);
    expect(checkout.result.current.buy.syncingQuantity).toBe(false);
    expect(checkout.result.current.buy.data.data.items[0].quantity).toBe(1);
    await tick();
    expect(put).toHaveBeenCalledTimes(1);
    expect(checkout.result.current.normal.syncingQuantity).toBe(false);
  });

  it("discards pending edits across logout/reset or a replaced cart session", async () => {
    const { result, client } = setup();
    localStorage.setItem("cart_session_id", "cart-a");
    click(() => result.current.changeQuantity(row(1), 1));
    localStorage.setItem("cart_session_id", "cart-b");
    await tick();
    expect(put).not.toHaveBeenCalled();
    click(() => { result.current.changeQuantity(row(1), 1); resetCartCache(client); });
    await tick();
    expect(put).not.toHaveBeenCalled();
  });

  it("preserves independent clients, explicit session headers and remove/blocked guards", async () => {
    const a = setup();
    const b = setup(true);
    localStorage.setItem("cart_session_id", "shopper");
    click(() => a.result.current.changeQuantity(row(1), 1));
    expect(b.result.current.isSaving(1)).toBe(false);
    click(() => {
      b.result.current.changeQuantity(row(1), 1);
      void b.result.current.removeItem(1);
      void a.result.current.removeItem(1);
    });
    expect(b.denied).toHaveBeenCalledTimes(2);
    expect(api.delete).not.toHaveBeenCalled();
    put.mockResolvedValue({ data: { data: { items: [row(1, 3), row(2)] } } });
    await tick();
    expect(put).toHaveBeenCalledWith("/cart/items/1", { quantity: 3 }, { headers: { "X-Cart-Session": "shopper" } });
    vi.mocked(api.delete).mockResolvedValue({ data: { data: { items: [row(2)] } } });
    await act(async () => a.result.current.removeItem(1));
    expect(api.delete).toHaveBeenCalledOnce();
  });
});
