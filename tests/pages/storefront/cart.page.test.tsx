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

const staticNeutral =
  /\b(?:bg|text|border|divide|ring)-(?:white|gray|slate|blue)(?:-\d+)?\b/;

beforeEach(() => {
  suspension.value = { openForSales: true, suspended: false };
  cartState.value = { data: { data: { items: [item] } }, isLoading: false };
  mutations.update.mockReset();
  mutations.remove.mockReset();
  mutations.update.mockResolvedValue(undefined);
  mutations.remove.mockResolvedValue(undefined);
});

afterEach(cleanup);

describe("storefront cart palette", () => {
  it("renders surfaces, totals, and links with tenant tokens", () => {
    const { container } = render(<CartPage />);

    const productLink = screen.getByRole("link", { name: "Tai nghe" });
    expect(productLink.className).toContain("text-tenant-foreground");
    expect(productLink.className).toContain("hover:underline");
    expect(productLink.className).not.toContain("hover:text-tenant-primary");

    const total = container.querySelector("span.text-xl");
    expect(total?.className).toContain("text-tenant-foreground");
    expect(total?.className).not.toContain("text-tenant-primary");

    const checkoutLink = screen.getByRole("link", { name: /Tiến hành thanh toán/ });
    expect(checkoutLink.className).toContain("bg-tenant-primary");
    expect(checkoutLink.className).toContain("text-tenant-primary-foreground");

    expect(container.innerHTML).toContain("bg-tenant-surface");
    expect(container.innerHTML).toContain("border-tenant-foreground/10");
    expect(container.innerHTML).not.toMatch(staticNeutral);
  });

  it("keeps the suspension status readable and disables checkout with tenant styling", () => {
    suspension.value = { openForSales: false, suspended: false };
    const { container } = render(<CartPage />);

    const status = screen.getByRole("status");
    expect(status.className).toContain("bg-amber-50");
    expect(status.className).toContain("text-amber-900");
    expect(status.className).toContain("max-sm:text-sm");

    expect(screen.queryByRole("link", { name: /Tiến hành thanh toán/ })).toBeNull();
    const disabled = container.querySelector('[aria-disabled="true"]');
    expect(disabled?.className).toContain("bg-tenant-foreground/10");
    expect(disabled?.className).toContain("text-tenant-foreground/50");
    expect(disabled?.className).not.toContain("bg-slate-200");
    expect(disabled?.className).toContain("max-sm:min-h-14");

    expect(container.innerHTML).not.toMatch(staticNeutral);
  });

  it("styles the empty cart with tenant background and foreground", () => {
    cartState.value = { data: { data: { items: [] } }, isLoading: false };
    const { container } = render(<CartPage />);

    const heading = screen.getByRole("heading", { level: 1 });
    expect(heading.className).toContain("text-2xl");

    const emptyHeading = screen.getByText("Giỏ hàng của bạn đang trống");
    expect(emptyHeading.className).toContain("text-tenant-foreground");
    expect(emptyHeading.className).toContain("max-sm:break-words");
    expect(emptyHeading.parentElement?.className).toContain("max-sm:p-6");

    const emptyDescription = screen.getByText(/Bạn chưa có sản phẩm nào/);
    expect(emptyDescription.className).toContain("max-sm:text-sm");

    const cta = screen.getByRole("link", { name: /Xem danh sách sản phẩm/ });
    expect(cta.className).toContain("bg-tenant-primary");
    expect(cta.className).toContain("text-tenant-primary-foreground");
    expect(cta.className).toContain("max-sm:min-h-12");
    expect(cta.className).toContain("max-sm:text-base");

    expect(container.innerHTML).toContain("bg-tenant-background");
    expect(container.innerHTML).not.toMatch(staticNeutral);
  });
});

describe("storefront cart mobile layout", () => {
  it("wraps item titles and gives mobile quantity and remove controls their own row", () => {
    const { container } = render(<CartPage />);

    const productLink = screen.getByRole("link", { name: "Tai nghe" });
    expect(productLink.className).toContain("line-clamp-1");
    expect(productLink.className).toContain("max-sm:line-clamp-none");
    expect(productLink.className).toContain("max-sm:break-words");
    expect(productLink.className).toContain("max-sm:text-base");
    expect(productLink.className).toContain("max-sm:min-h-11");

    const variant = screen.getByText(/Phân loại:/);
    expect(variant.className).toContain("max-sm:text-sm");
    expect(variant.className).toContain("max-sm:break-words");

    const itemPrice = container.querySelector("div.text-sm.font-extrabold");
    expect(itemPrice?.className).toContain("max-sm:text-base");
    expect(itemPrice?.className).toContain("max-sm:whitespace-nowrap");

    const image = screen.getByRole("img", { name: "Tai nghe" });
    expect(image.parentElement?.className).toContain("max-sm:h-18");
    expect(image.parentElement?.className).toContain("max-sm:w-18");

    const decrement = screen.getByRole("button", { name: "Giảm số lượng" });
    const increment = screen.getByRole("button", { name: "Tăng số lượng" });
    expect(decrement.className).toContain("max-sm:min-h-11");
    expect(decrement.className).toContain("max-sm:min-w-11");
    expect(increment.className).toContain("max-sm:min-h-11");
    expect(increment.className).toContain("max-sm:min-w-11");

    const controls = decrement.parentElement?.parentElement;
    expect(controls?.className).toContain("flex-col");
    expect(controls?.className).toContain("max-sm:flex-row");
    expect(controls?.className).toContain("max-sm:w-full");
    expect(controls?.className).toContain("max-sm:justify-between");

    const remove = screen.getByRole("button", { name: "Xóa Tai nghe khỏi giỏ" });
    expect(remove.className).toContain("max-sm:min-h-11");
    expect(remove.className).toContain("max-sm:min-w-11");
    expect(remove.className).toContain("max-sm:text-sm");
    expect(remove.textContent).toContain("Xóa");

    const itemCard = controls?.parentElement;
    expect(itemCard?.className).toContain("max-sm:flex-wrap");
    expect(itemCard?.className).toContain("max-sm:items-start");

    expect(screen.queryByRole("button", { name: /Xem SKU/ })).toBeNull();
  });

  it("truncates long mobile SKUs with an accessible expansion toggle", () => {
    const longSku = "SKU-2026-EXTRA-LONG-VARIANT-CODE-0001";
    cartState.value = {
      data: { data: { items: [{ ...item, variant: { ...item.variant, sku: longSku } }] } },
      isLoading: false,
    };
    const { container } = render(<CartPage />);

    const skuText = container.querySelector("#cart-page-sku-1");
    expect(skuText?.textContent).toContain(longSku);
    expect(skuText?.className).toContain("max-sm:text-sm");
    expect(skuText?.className).toContain("max-sm:break-all");
    expect(skuText?.className).toContain("max-sm:line-clamp-1");

    const toggle = screen.getByRole("button", { name: "Xem SKU đầy đủ" });
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    expect(toggle.getAttribute("aria-controls")).toBe("cart-page-sku-1");
    expect(toggle.className).toContain("hidden");
    expect(toggle.className).toContain("max-sm:inline-flex");
    expect(toggle.className).toContain("min-h-11");
    expect(toggle.className).toContain("min-w-11");

    fireEvent.click(toggle);
    const collapse = screen.getByRole("button", { name: "Thu gọn SKU" });
    expect(collapse.getAttribute("aria-expanded")).toBe("true");
    expect(container.querySelector("#cart-page-sku-1")?.className).not.toContain("max-sm:line-clamp-1");
    expect(container.querySelector("#cart-page-sku-1")?.className).toContain("max-sm:break-all");
  });

  it("keeps the mobile summary card inside the viewport", () => {
    const { container } = render(<CartPage />);

    const totalRow = screen.getByText("Tổng thanh toán").parentElement;
    expect(totalRow?.className).toContain("max-sm:flex-wrap");
    expect(totalRow?.className).toContain("max-sm:items-baseline");

    const total = container.querySelector("span.text-xl");
    expect(total?.className).toContain("max-sm:whitespace-nowrap");
    expect(total?.className).toContain("max-sm:shrink-0");

    const checkoutLink = screen.getByRole("link", { name: /Tiến hành thanh toán/ });
    expect(checkoutLink.className).toContain("max-sm:min-h-14");
  });

  it("updates quantity and removes items through the shared line controls", async () => {
    render(<CartPage />);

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
      render(<CartPage />);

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
});
