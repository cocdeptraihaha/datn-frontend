import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import api from "@/lib/api";
import { queryKeys } from "@/lib/query-keys";
import { CART_QUANTITY_DELAY } from "@/features/cart/quantity-edits";
import CartDrawer from "@/components/storefront/CartDrawer";
import CartPage from "@/app/(storefront)/[store]/cart/page";
import { createTestQueryClient } from "../../support/test-utils";

vi.mock("@/lib/api", () => ({ default: { get: vi.fn(), put: vi.fn(), delete: vi.fn() } }));
vi.mock("@/components/storefront/StoreHeader", () => ({ default: () => <header /> }));
vi.mock("@/components/storefront/useStorefrontSuspension", () => ({
  useStorefrontSuspension: () => ({ openForSales: true, suspended: false }),
}));

const cart = (quantity: number, id = 1) => ({
  data: { items: [{
    id, variant_id: 10, quantity,
    variant: { id: 10, sku: "TEST", price: 10000, stock_quantity: 15,
      product: { id: 20, name: "Áo kiểm thử", slug: "ao-test" } },
  }] },
});

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>(r => { resolve = r; });
  return { promise, resolve };
}

function mount(view: "page" | "drawer", data = cart(2)) {
  const client = createTestQueryClient();
  client.setQueryDefaults(queryKeys.cart, { staleTime: Infinity });
  client.setQueryData(queryKeys.cart, data);
  vi.mocked(api.get).mockResolvedValue({ data });
  return render(
    <QueryClientProvider client={client}>
      {view === "page" ? <CartPage /> : <CartDrawer isOpen onClose={vi.fn()} />}
    </QueryClientProvider>,
  );
}

const tick = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });

describe("cart quantity feedback", () => {
  beforeEach(() => { vi.useFakeTimers(); vi.resetAllMocks(); localStorage.clear(); });
  afterEach(() => { cleanup(); vi.useRealTimers(); localStorage.clear(); });

  it.each(["page", "drawer"] as const)("keeps %s quantity visually spinner-free and checkout guarded during rapid edits", async (view) => {
    const request = deferred<{ data: ReturnType<typeof cart> }>();
    vi.mocked(api.put).mockReturnValue(request.promise);
    const { container } = mount(view);
    const plus = screen.getByRole("button", { name: "Tăng số lượng" });
    const minus = screen.getByRole("button", { name: "Giảm số lượng" });
    const checkout = view === "page" ? "Tiến hành thanh toán" : "Thanh toán";

    fireEvent.click(plus);
    fireEvent.click(plus);
    fireEvent.click(plus);
    fireEvent.click(minus);
    expect(plus.parentElement?.querySelector("span")?.textContent).toBe("4");
    expect(container.querySelector(".animate-spin")).toBeNull();
    expect(screen.queryByRole("link", { name: checkout })).toBeNull();
    expect(vi.mocked(api.put)).not.toHaveBeenCalled();
    if (view === "drawer") {
      expect(screen.getByText("Đang đồng bộ số lượng").className).toContain("sr-only");
    }

    await tick(CART_QUANTITY_DELAY);
    expect(vi.mocked(api.put)).toHaveBeenCalledTimes(1);
    expect(vi.mocked(api.put)).toHaveBeenCalledWith("/cart/items/1", { quantity: 4 });
    expect(container.querySelector(".animate-spin")).toBeNull();
    expect(screen.queryByRole("link", { name: checkout })).toBeNull();
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Tăng số lượng" }).disabled).toBe(false);

    await act(async () => request.resolve({ data: cart(4) }));
    await tick(0);
    expect(screen.getByRole("link", { name: checkout })).toBeTruthy();
    expect(screen.queryByText("Đang đồng bộ số lượng")).toBeNull();
    expect(plus.parentElement?.querySelector("span")?.textContent).toBe("4");
  });

  it("retains the drawer spinner while a newly added item lacks a confirmed ID", () => {
    const { container } = mount("drawer", cart(1, -1));
    expect(container.querySelector(".animate-spin")).not.toBeNull();
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Tăng số lượng" }).disabled).toBe(true);
  });
});
