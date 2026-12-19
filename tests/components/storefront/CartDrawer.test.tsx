import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { toast } from "sonner";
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
    onClick,
  }: {
    href: string;
    className?: string;
    children: React.ReactNode;
    onClick?: () => void;
  }) => (
    <a href={href} className={className} onClick={onClick}>
      {children}
    </a>
  ),
}));

vi.mock("next/image", () => ({
  default: ({ alt, className }: { alt: string; className?: string }) => (
    <span role="img" aria-label={alt} className={className} />
  ),
}));

vi.mock("sonner", () => ({
  toast: { error: vi.fn() },
}));

vi.mock("@/components/storefront/useStorefrontSuspension", () => ({
  useStorefrontSuspension: () => suspension.value,
}));

vi.mock("@/features/cart/queries", () => ({
  useCartQuery: () => cartState.value,
  useUpdateCartItemMutation: () => ({ mutateAsync: mutations.update }),
  useRemoveCartItemMutation: () => ({ mutateAsync: mutations.remove })
}));

import CartDrawer from "@/components/storefront/CartDrawer";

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

describe("storefront cart drawer mobile layout", () => {
  it("wraps the title and gives item controls a labeled touch-friendly row", async () => {
    render(<CartDrawer isOpen onClose={vi.fn()} />);

    const title = screen.getByText("Tai nghe");
    expect(title.className).toContain("line-clamp-1");
    expect(title.className).toContain("max-sm:line-clamp-none");
    expect(title.className).toContain("max-sm:break-words");
    expect(title.className).toContain("max-sm:text-base");
    expect(title.parentElement?.className).toContain("max-sm:flex-1");

    const variant = screen.getByText("Màu: Đen");
    expect(variant.className).toContain("max-sm:text-sm");
    expect(variant.className).toContain("max-sm:break-words");

    const itemPrice = screen.getByText(/120\.000/);
    expect(itemPrice.className).toContain("max-sm:text-base");
    expect(itemPrice.className).toContain("max-sm:whitespace-nowrap");

    const image = screen.getByRole("img", { name: "Tai nghe" });
    expect(image.className).toContain("shrink-0");
    expect(image.className).toContain("h-18");
    expect(image.className).toContain("w-18");

    const decrement = screen.getByRole("button", { name: "Giảm số lượng" });
    const increment = screen.getByRole("button", { name: "Tăng số lượng" });
    expect(decrement.className).toContain("max-sm:min-h-11");
    expect(decrement.className).toContain("max-sm:min-w-11");
    expect(increment.className).toContain("max-sm:min-h-11");
    expect(increment.className).toContain("max-sm:min-w-11");

    const quantityContainer = decrement.parentElement;
    const quantityValue = quantityContainer?.querySelector("span");
    expect(quantityValue?.className).toContain("max-sm:w-10");
    expect(quantityValue?.className).toContain("max-sm:text-base");

    const controlsRow = quantityContainer?.parentElement?.parentElement;
    expect(controlsRow?.className).toContain("max-sm:w-full");
    expect(controlsRow?.className).toContain("max-sm:border-t");
    expect(controlsRow?.className).toContain("max-sm:border-tenant-foreground/10");
    expect(controlsRow?.className).toContain("max-sm:pt-3");

    const contentWrapper = controlsRow?.parentElement;
    expect(contentWrapper?.className).toContain("min-w-0");
    expect(contentWrapper?.className).toContain("max-sm:contents");

    const itemCard = contentWrapper?.parentElement;
    expect(itemCard?.className).toContain("bg-tenant-background/70");
    expect(itemCard?.className).toContain("border-tenant-foreground/10");
    expect(itemCard?.className).toContain("max-sm:flex-wrap");
    expect(itemCard?.className).toContain("max-sm:items-start");

    const remove = screen.getByRole("button", { name: "Xóa Tai nghe khỏi giỏ" });
    expect(remove.className).toContain("max-sm:min-h-11");
    expect(remove.className).toContain("max-sm:min-w-11");
    expect(remove.className).toContain("max-sm:text-sm");
    expect(remove.textContent).toContain("Xóa");
    const mobileRemoveLabel = remove.querySelector("span");
    expect(mobileRemoveLabel?.className).toContain("hidden");
    expect(mobileRemoveLabel?.className).toContain("max-sm:inline");

    fireEvent.click(increment);
    await waitFor(() =>
      expect(mutations.update).toHaveBeenCalledWith({ itemId: 1, quantity: 3 }),
    );
    await waitFor(() => expect((remove as HTMLButtonElement).disabled).toBe(false));

    fireEvent.click(remove);
    await waitFor(() => expect(mutations.remove).toHaveBeenCalledWith(1));
  });

  it("fits the drawer header and summary footer with mobile touch targets", () => {
    render(<CartDrawer isOpen onClose={vi.fn()} />);

    const close = screen.getByRole("button", { name: "Đóng giỏ hàng" });
    expect(close.className).toContain("max-sm:min-h-11");
    expect(close.className).toContain("max-sm:min-w-11");

    const drawerTitle = screen.getByRole("heading", { name: "Giỏ hàng của bạn" });
    expect(drawerTitle.className).toContain("min-w-0");
    expect(drawerTitle.className).toContain("max-sm:text-base");
    expect(drawerTitle.className).toContain("max-sm:break-words");

    const note = screen.getByText(/Phí vận chuyển và voucher/);
    expect(note.className).toContain("max-sm:text-sm");

    const viewCart = screen.getByRole("link", { name: "Xem giỏ hàng" });
    expect(viewCart.className).toContain("max-sm:min-h-12");
    expect(viewCart.className).toContain("max-sm:text-base");

    const checkout = screen.getByRole("link", { name: /Thanh toán/ });
    expect(checkout.className).toContain("max-sm:min-h-12");
    expect(checkout.className).toContain("max-sm:text-base");

    const subtotalLabel = screen.getByText("Tạm tính");
    expect(subtotalLabel.parentElement?.className).toContain("max-sm:flex-wrap");
    const subtotalValue = screen.getByText(/240\.000/);
    expect(subtotalValue.className).toContain("max-sm:whitespace-nowrap");
    expect(subtotalValue.className).toContain("max-sm:shrink-0");
  });

  it("fits the empty state and closes from the touch-friendly button", () => {
    cartState.value = { data: { data: { items: [] } }, isLoading: false };
    const onClose = vi.fn();
    render(<CartDrawer isOpen onClose={onClose} />);

    const emptyHeading = screen.getByText("Giỏ hàng đang trống");
    expect(emptyHeading.className).toContain("text-tenant-foreground");
    const description = screen.getByText(/Khám phá các sản phẩm/);
    expect(description.className).toContain("max-sm:text-sm");
    expect(screen.queryByRole("link", { name: "Xem giỏ hàng" })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Đóng giỏ hàng" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("disables checkout and item actions with tenant styling when suspended", () => {
    suspension.value = { openForSales: false, suspended: false };
    render(<CartDrawer isOpen onClose={vi.fn()} />);

    const status = screen.getByRole("status");
    expect(status.className).toContain("max-sm:text-sm");
    expect(screen.queryByRole("link", { name: /Thanh toán/ })).toBeNull();
    const disabled = document.querySelector('[aria-disabled="true"]');
    expect(disabled?.className).toContain("text-tenant-foreground/50");
    expect(disabled?.className).toContain("max-sm:min-h-12");
    expect(
      (screen.getByRole("button", { name: "Tăng số lượng" }) as HTMLButtonElement).disabled,
    ).toBe(true);
  });

  it("reports API update errors in the drawer toast and falls back for remove errors", async () => {
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const errorToast = toast.error as unknown as ReturnType<typeof vi.fn>;
    errorToast.mockReset();
    try {
      render(<CartDrawer isOpen onClose={vi.fn()} />);

      mutations.update.mockRejectedValueOnce({
        response: { data: { message: "Hết hàng" } },
      });
      fireEvent.click(screen.getByRole("button", { name: "Tăng số lượng" }));
      await waitFor(() => expect(errorToast).toHaveBeenCalledWith("Hết hàng"));
      await waitFor(() =>
        expect(
          (screen.getByRole("button", { name: "Tăng số lượng" }) as HTMLButtonElement).disabled,
        ).toBe(false),
      );

      mutations.remove.mockRejectedValueOnce(new Error("network"));
      fireEvent.click(screen.getByRole("button", { name: "Xóa Tai nghe khỏi giỏ" }));
      await waitFor(() =>
        expect(errorToast).toHaveBeenCalledWith("Không thể xóa sản phẩm khỏi giỏ hàng"),
      );
    } finally {
      consoleSpy.mockRestore();
    }
  });
});
