import { cleanup, render, screen } from "@testing-library/react";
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

vi.mock("@/lib/queries", () => ({
  useCartQuery: () => cartState.value,
  useUpdateCartItemMutation: () => ({ mutateAsync: vi.fn() }),
  useRemoveCartItemMutation: () => ({ mutateAsync: vi.fn() }),
}));

import CartPage from "./page";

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

    expect(screen.queryByRole("link", { name: /Tiến hành thanh toán/ })).toBeNull();
    const disabled = container.querySelector('[aria-disabled="true"]');
    expect(disabled?.className).toContain("bg-tenant-foreground/10");
    expect(disabled?.className).toContain("text-tenant-foreground/50");
    expect(disabled?.className).not.toContain("bg-slate-200");

    expect(container.innerHTML).not.toMatch(staticNeutral);
  });

  it("styles the empty cart with tenant background and foreground", () => {
    cartState.value = { data: { data: { items: [] } }, isLoading: false };
    const { container } = render(<CartPage />);

    const heading = screen.getByText("Giỏ hàng của bạn đang trống");
    expect(heading.className).toContain("text-tenant-foreground");

    const cta = screen.getByRole("link", { name: /Xem danh sách sản phẩm/ });
    expect(cta.className).toContain("bg-tenant-primary");
    expect(cta.className).toContain("text-tenant-primary-foreground");

    expect(container.innerHTML).toContain("bg-tenant-background");
    expect(container.innerHTML).not.toMatch(staticNeutral);
  });
});
