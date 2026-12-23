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

});
