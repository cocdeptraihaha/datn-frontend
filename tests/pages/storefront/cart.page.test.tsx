import { QueryWrapper } from "../../support/test-utils";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CartItemData } from "@/components/storefront/CartDrawer";

const suspension = vi.hoisted(() => ({
  value: { openForSales: true, suspended: false },
}));

const cartState = vi.hoisted(() => ({
  value: {
    data: { data: { items: [] as CartItemData[] } },
    isLoading: false,
  },
}));

const mutations = vi.hoisted(() => ({
  update: vi.fn(),
  remove: vi.fn(),
}));

vi.mock("next/link", () => ({
  default: ({
    href,
    className,
    children,
  }: {
    href: string;
    className?: string;
    children: React.ReactNode;
  }) => (
    <a href={href} className={className}>
      {children}
    </a>
  ),
}));

vi.mock("next/image", () => ({
  default: ({ alt, className }: { alt: string; className?: string }) => (
    <span role="img" aria-label={alt} className={className} />
  ),
}));

vi.mock("@/components/storefront/StoreHeader", () => ({
  default: () => <header data-testid="store-header" />,
}));

vi.mock("@/components/storefront/useStorefrontSuspension", () => ({
  useStorefrontSuspension: () => suspension.value,
}));

vi.mock("@/features/cart/queries", () => ({
  useCartQuery: () => cartState.value,
  useUpdateCartItemMutation: () => ({ mutateAsync: mutations.update }),
  useRemoveCartItemMutation: () => ({ mutateAsync: mutations.remove })
}));

import CartPage from "@/app/(storefront)/[store]/cart/page";

const item: CartItemData = {
  id: 1,
  variant_id: 10,
  quantity: 2,
  variant: {
    id: 10,
    sku: "SKU-1",
    price: "120000.00",
    stock_quantity: 5,
    options_summary: { "Màu": "Đen" },
    product: {
      id: 5,
      name: "Tai nghe",
      slug: "tai-nghe",
      thumbnail: { media: { url: "https://example.com/a.jpg" } },
    },
  },
};

beforeEach(() => {
  suspension.value = { openForSales: true, suspended: false };
  cartState.value = { data: { data: { items: [item] } }, isLoading: false };
  mutations.update.mockReset();
  mutations.remove.mockReset();
  mutations.update.mockResolvedValue(undefined);
  mutations.remove.mockResolvedValue(undefined);
});

afterEach(cleanup);

describe("storefront cart page", () => {
  it("blocks checkout when the shop is suspended", () => {
    suspension.value = { openForSales: false, suspended: true };
    const { container } = render(<CartPage />, { wrapper: QueryWrapper });

    expect(screen.getByRole("status")).toBeTruthy();
    expect(screen.queryByRole("link", { name: /Tiến hành thanh toán/ })).toBeNull();
    expect(container.querySelector('[aria-disabled="true"]')).toBeTruthy();
  });

  it("blocks new checkout and growth but permits reduction and removal if the plan is expired", async () => {
    suspension.value = { openForSales: false, suspended: false };
    render(<CartPage />, { wrapper: QueryWrapper });
    expect((screen.getByRole("button", { name: "Tăng số lượng" }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.queryByRole("link", { name: /Tiến hành thanh toán/ })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Giảm số lượng" }));
    await waitFor(() => expect(mutations.update).toHaveBeenCalledWith({ itemId: 1, quantity: 1 }));
    await waitFor(() => expect((screen.getByRole("button", {name: "Xóa Tai nghe khỏi giỏ"}) as HTMLButtonElement).disabled).toBe(false));
    fireEvent.click(screen.getByRole("button", { name: "Xóa Tai nghe khỏi giỏ" }));
    await waitFor(() => expect(mutations.remove).toHaveBeenCalledWith(1));
  });

  it("updates quantity and removes items through the shared line controls", async () => {
    render(<CartPage />, { wrapper: QueryWrapper });

    fireEvent.click(screen.getByRole("button", { name: "Tăng số lượng" }));
    await waitFor(() =>
      expect(mutations.update).toHaveBeenCalledWith({ itemId: 1, quantity: 3 }),
    );
    await waitFor(() =>
      expect(
        (screen.getByRole("button", { name: "Tăng số lượng" }) as HTMLButtonElement).disabled,
      ).toBe(false),
    );

    fireEvent.click(screen.getByRole("button", { name: "Giảm số lượng" }));
    await waitFor(() =>
      expect(mutations.update).toHaveBeenLastCalledWith({ itemId: 1, quantity: 1 }),
    );
    await waitFor(() =>
      expect(
        (screen.getByRole("button", { name: "Tăng số lượng" }) as HTMLButtonElement).disabled,
      ).toBe(false),
    );

    fireEvent.click(screen.getByRole("button", { name: "Xóa Tai nghe khỏi giỏ" }));
    await waitFor(() => expect(mutations.remove).toHaveBeenCalledWith(1));
  });

  it("shows API and fallback alert messages for failed line actions", async () => {
    const alertSpy = vi.spyOn(window, "alert").mockImplementation(() => {});
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      render(<CartPage />, { wrapper: QueryWrapper });

      mutations.update.mockRejectedValueOnce({
        response: { data: { message: "Hết hàng" } },
      });
      fireEvent.click(screen.getByRole("button", { name: "Tăng số lượng" }));
      await waitFor(() => expect(alertSpy).toHaveBeenCalledWith("Hết hàng"));
      await waitFor(() =>
        expect(
          (screen.getByRole("button", { name: "Tăng số lượng" }) as HTMLButtonElement).disabled,
        ).toBe(false),
      );

      mutations.update.mockRejectedValueOnce(new Error("network"));
      fireEvent.click(screen.getByRole("button", { name: "Tăng số lượng" }));
      await waitFor(() =>
        expect(alertSpy).toHaveBeenCalledWith("Không thể cập nhật số lượng"),
      );
      await waitFor(() =>
        expect(
          (screen.getByRole("button", { name: "Tăng số lượng" }) as HTMLButtonElement).disabled,
        ).toBe(false),
      );

      mutations.remove.mockRejectedValueOnce(new Error("network"));
      fireEvent.click(screen.getByRole("button", { name: "Xóa Tai nghe khỏi giỏ" }));
      await waitFor(() =>
        expect(alertSpy).toHaveBeenCalledWith("Không thể xóa sản phẩm khỏi giỏ hàng"),
      );
      await waitFor(() =>
        expect(
          (screen.getByRole("button", { name: "Xóa Tai nghe khỏi giỏ" }) as HTMLButtonElement)
            .disabled,
        ).toBe(false),
      );
    } finally {
      alertSpy.mockRestore();
      errorSpy.mockRestore();
    }
  });

  it("prevents exceeding stock, recovers stale overstock and permits removing sold-out rows", async () => {
    cartState.value.data.data.items = [{ ...item, quantity: 8, variant: { ...item.variant, stock_quantity: 3 } }];
    const view = render(<CartPage />, { wrapper: QueryWrapper });
    const increment = screen.getByRole("button", { name: "Tăng số lượng" }) as HTMLButtonElement;
    expect(increment.disabled).toBe(true);
    fireEvent.click(increment);
    expect(mutations.update).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Giảm số lượng" }));
    await waitFor(() => expect(mutations.update).toHaveBeenCalledWith({ itemId: 1, quantity: 3 }));
    await waitFor(() => expect((screen.getByRole("button", {name: "Giảm số lượng"}) as HTMLButtonElement).disabled).toBe(false));
    cartState.value.data.data.items = [{ ...item, variant: { ...item.variant, stock_quantity: 0 } }];
    view.rerender(<CartPage />);
    expect((screen.getByRole("button", {name: "Tăng số lượng"}) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole("button", {name: "Giảm số lượng"}) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText(/Hết hàng hoặc ngừng bán/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", {name: "Xóa Tai nghe khỏi giỏ"}));
    await waitFor(() => expect(mutations.remove).toHaveBeenCalledWith(1));
  });
});
