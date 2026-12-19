import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { useOrderQueryMock } = vi.hoisted(() => ({
  useOrderQueryMock: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useSearchParams: () => ({
    get: (key: string) => (key === "order_number" ? "ORD-1" : null),
  }),
}));

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    className,
  }: {
    href: string;
    children: React.ReactNode;
    className?: string;
  }) => (
    <a href={href} className={className}>
      {children}
    </a>
  ),
}));

vi.mock("@/features/checkout/queries", () => ({
  useOrderQuery: useOrderQueryMock
}));

import CheckoutSuccessPage from "@/app/(storefront)/[store]/checkout/success/page";

const order = {
  order_number: "ORD-1",
  grand_total: 240000,
  customer_name: "Nguyễn Văn A",
  customer_phone: "0901234567",
  payment_method: "cod",
  shipping_address: {
    address: "12 Lê Lợi",
    city: "TP.HCM",
  },
};

beforeEach(() => {
  vi.resetAllMocks();
  useOrderQueryMock.mockReturnValue({
    isLoading: false,
    data: { data: order },
  });
});

afterEach(cleanup);

describe("CheckoutSuccessPage", () => {
  it("loads the order from the query string on reload and renders the server payment method", () => {
    useOrderQueryMock.mockReturnValue({
      isLoading: false,
      data: { data: { ...order, payment_method: "banking" } },
    });

    render(<CheckoutSuccessPage />);

    expect(useOrderQueryMock).toHaveBeenCalledWith("ORD-1");
    expect(screen.getByText("Chuyển khoản")).toBeTruthy();
  });

  it("uses tenant palette tokens while preserving the success status color", () => {
    const { container } = render(<CheckoutSuccessPage />);

    const heading = screen.getByText("Đặt hàng thành công!");
    const statusCircle = heading.previousElementSibling;
    expect(statusCircle?.className).toContain("bg-emerald-50");
    expect(statusCircle?.className).toContain("text-emerald-500");

    const card = heading.parentElement;
    expect(card?.className).toContain("bg-tenant-surface");
    expect(card?.className).toContain("border-tenant-foreground/10");
    expect(card?.className).toContain("shadow-tenant-foreground/10");

    expect(screen.getByText(/Cảm ơn bạn đã mua sắm/).className).toContain(
      "sf-muted",
    );
    expect(screen.getByText("Mã đơn hàng").className).toContain("sf-muted");
    expect(screen.getByText("Tổng tiền").className).toContain("sf-muted");

    const orderBox = screen
      .getByText("Mã đơn hàng")
      .closest("div.bg-tenant-background");
    expect(orderBox?.className).toContain("border-tenant-foreground/10");

    expect(screen.getByText("ORD-1").className).toContain(
      "text-tenant-foreground",
    );
    const total = screen.getByText(/240\.000/);
    expect(total.className).toContain("text-tenant-foreground");
    expect(total.className).not.toContain("text-tenant-primary");

    expect(screen.getByText("Khách hàng").className).toContain("sf-muted");
    expect(screen.getByText("0901234567").className).toContain("sf-muted");
    expect(screen.getByText(/12 Lê Lợi/).className).toContain(
      "text-tenant-foreground",
    );

    const copy = screen.getByRole("button");
    expect(copy.className).toContain("text-tenant-foreground/60");
    expect(copy.className).toContain("hover:bg-tenant-surface");
    expect(copy.className).toContain(
      "focus-visible:ring-offset-tenant-background",
    );
    expect(copy.className).not.toContain("text-tenant-primary");

    const home = screen.getByRole("link", { name: /Về trang chủ/ });
    expect(home.className).toContain("bg-tenant-primary");
    expect(home.className).toContain("text-tenant-primary-foreground");
    expect(home.className).toContain("shadow-tenant-primary/25");
    expect(home.className).not.toContain("shadow-blue-500");

    const trackOrder = screen.getByRole("link", {
      name: /Theo dõi đơn hàng/,
    });
    expect(trackOrder.className).toContain("border-tenant-foreground/10");
    expect(trackOrder.className).toContain("text-tenant-foreground");
    expect(trackOrder.className).toContain("hover:bg-tenant-background");
    expect(trackOrder.className).not.toMatch(/gray-/);

    expect(container.innerHTML).not.toMatch(
      /\b(?:text|bg|border|ring|divide|shadow|from|via|to)-(?:gray|slate)-\d/,
    );
    expect(container.innerHTML).not.toMatch(/shadow-blue-500/);
    expect(container.innerHTML).not.toMatch(
      /\b(?:text|bg|border|ring|divide)-white\b/,
    );
  });

  it("tokens the loading spinner", () => {
    useOrderQueryMock.mockReturnValue({ isLoading: true, data: undefined });

    const { container } = render(<CheckoutSuccessPage />);

    const spinner = container.querySelector("svg.animate-spin");
    expect(spinner?.getAttribute("class")).toContain("text-tenant-foreground");
    expect(spinner?.getAttribute("class")).not.toContain("text-tenant-primary");
    expect(container.innerHTML).not.toMatch(
      /\b(?:text|bg|border|ring|divide|shadow)-(?:gray|slate)-\d/,
    );
  });

  it("tokens the missing-order empty state and action", () => {
    useOrderQueryMock.mockReturnValue({ isLoading: false, data: { data: null } });

    const { container } = render(<CheckoutSuccessPage />);

    const heading = screen.getByText("Không tìm thấy đơn hàng");
    expect(heading.previousElementSibling?.getAttribute("class")).toContain(
      "text-tenant-foreground/30",
    );
    expect(
      screen.getByText(/Đơn hàng của bạn có thể đã hoàn tất/).className,
    ).toContain("sf-muted");
    const home = screen.getByRole("link", {
      name: "Về trang chủ mua sắm",
    });
    expect(home.className).toContain("bg-tenant-primary");
    expect(home.className).toContain("text-tenant-primary-foreground");
    expect(container.innerHTML).not.toMatch(
      /\b(?:text|bg|border|ring|divide|shadow)-(?:gray|slate)-\d/,
    );
    expect(container.innerHTML).not.toMatch(
      /\b(?:text|bg|border|ring|divide)-white\b/,
    );
  });

  it("applies mobile-only typography, layout and touch-target safeguards", () => {
    const { container } = render(<CheckoutSuccessPage />);

    const heading = screen.getByText("Đặt hàng thành công!");
    expect(heading.className).toContain("max-sm:text-2xl");
    const card = heading.parentElement;
    expect(card?.className).toContain("max-sm:p-4");

    const copy = screen.getByRole("button");
    expect(copy.className).toContain("max-sm:min-h-11");
    expect(copy.className).toContain("max-sm:min-w-11");

    const home = screen.getByRole("link", { name: /Về trang chủ/ });
    expect(home.className).toContain("max-sm:min-h-14");

    const trackOrder = screen.getByRole("link", {
      name: /Theo dõi đơn hàng/,
    });
    expect(trackOrder.className).toContain("max-sm:min-h-12");

    const orderNumber = screen.getByText("ORD-1");
    expect(orderNumber.className).toContain("break-all");
    expect(container.innerHTML).not.toMatch(
      /\b(?:text|bg|border|ring|divide)-white\b/,
    );
  });
});
