import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { useVnpayCallbackQueryMock, searchState } = vi.hoisted(() => ({
  useVnpayCallbackQueryMock: vi.fn(),
  searchState: { params: {} as Record<string, string> },
}));

vi.mock("next/navigation", () => ({
  useSearchParams: () => ({
    entries: () => new Map(Object.entries(searchState.params)).entries(),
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
  useVnpayCallbackQuery: useVnpayCallbackQueryMock
}));

import VNPayReturnPage from "@/app/(storefront)/[store]/checkout/vnpay-return/page";

const successResult = {
  success: true,
  message: "Giao dịch thành công",
  order: {
    order_number: "ORD-1",
    financial_status: "paid",
    grand_total: 240000,
  },
};

beforeEach(() => {
  vi.resetAllMocks();
  searchState.params = { vnp_TxnRef: "ORD-1" };
  useVnpayCallbackQueryMock.mockReturnValue({
    isLoading: false,
    data: successResult,
  });
});

afterEach(cleanup);

describe("VNPayReturnPage", () => {
  it("never treats success-like URL parameters as payment proof", () => {
    searchState.params = {
      vnp_TxnRef: "ORD-1",
      vnp_ResponseCode: "00",
      vnp_TransactionStatus: "00",
    };
    useVnpayCallbackQueryMock.mockReturnValue({
      isLoading: false,
      data: {
        success: false,
        message: "Xác thực callback thất bại",
        order: null,
      },
    });

    render(<VNPayReturnPage />);

    expect(screen.getByText("Thanh toán không thành công")).toBeTruthy();
    expect(screen.queryByText("Thanh toán VNPAY thành công!")).toBeNull();
    expect(screen.queryByRole("link", { name: /Xem chi tiết đơn hàng/ })).toBeNull();
    expect(useVnpayCallbackQueryMock).toHaveBeenCalledWith(
      expect.objectContaining({
        vnp_TxnRef: "ORD-1",
        vnp_ResponseCode: "00",
      }),
    );
  });

  it("requires a transaction reference before showing callback success", () => {
    searchState.params = { vnp_ResponseCode: "00" };
    useVnpayCallbackQueryMock.mockReturnValue({
      isLoading: false,
      data: successResult,
    });

    render(<VNPayReturnPage />);

    expect(screen.getByText("Thanh toán không thành công")).toBeTruthy();
    expect(
      screen.getByText("Không tìm thấy thông tin giao dịch VNPAY"),
    ).toBeTruthy();
    expect(screen.queryByText("Thanh toán VNPAY thành công!")).toBeNull();
    expect(screen.queryByRole("link", { name: /Xem chi tiết đơn hàng/ })).toBeNull();
  });

  it("uses tenant palette tokens while preserving success status colors", () => {
    const { container } = render(<VNPayReturnPage />);

    const heading = screen.getByText("Thanh toán VNPAY thành công!");
    const statusCircle = heading.previousElementSibling;
    expect(statusCircle?.className).toContain("bg-emerald-50");
    expect(statusCircle?.className).toContain("text-emerald-500");

    const statusPill = screen.getByText("Đã thanh toán");
    expect(statusPill.className).toContain("bg-emerald-100");
    expect(statusPill.className).toContain("text-emerald-700");

    expect(screen.getByText("Mã đơn hàng").className).toContain("sf-muted");
    expect(screen.getByText("Trạng thái thanh toán").className).toContain(
      "sf-muted",
    );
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

    const home = screen.getByRole("link", { name: /Về trang chủ/ });
    expect(home.className).toContain("bg-tenant-primary");
    expect(home.className).toContain("text-tenant-primary-foreground");
    expect(home.className).toContain("shadow-tenant-primary/25");
    expect(home.className).not.toContain("shadow-blue-500");

    const details = screen.getByRole("link", {
      name: /Xem chi tiết đơn hàng/,
    });
    expect(details.getAttribute("href")).toBe(
      "/checkout/success?order_number=ORD-1",
    );
    expect(details.className).toContain("border-tenant-foreground/10");
    expect(details.className).toContain("text-tenant-foreground");
    expect(details.className).toContain("hover:bg-tenant-background");
    expect(details.className).not.toMatch(/gray-/);

    expect(container.innerHTML).not.toMatch(
      /\b(?:text|bg|border|ring|divide|shadow|from|via|to)-(?:gray|slate)-\d/,
    );
    expect(container.innerHTML).not.toMatch(/shadow-blue-500/);
    expect(container.innerHTML).not.toMatch(
      /\b(?:text|bg|border|ring|divide)-white\b/,
    );
  });

  it("keeps the amber unpaid status and rose failure status", () => {
    useVnpayCallbackQueryMock.mockReturnValue({
      isLoading: false,
      data: {
        ...successResult,
        order: { ...successResult.order, financial_status: "unpaid" },
      },
    });
    render(<VNPayReturnPage />);

    const unpaidPill = screen.getByText("Chưa thanh toán");
    expect(unpaidPill.className).toContain("bg-amber-100");
    expect(unpaidPill.className).toContain("text-amber-700");
    cleanup();

    useVnpayCallbackQueryMock.mockReturnValue({
      isLoading: false,
      data: {
        success: false,
        message: "Giao dịch không hợp lệ",
        order: null,
      },
    });
    const { container } = render(<VNPayReturnPage />);

    const failureHeading = screen.getByText("Thanh toán không thành công");
    expect(failureHeading.previousElementSibling?.className).toContain(
      "bg-rose-50",
    );
    expect(failureHeading.previousElementSibling?.className).toContain(
      "text-rose-500",
    );
    expect(screen.queryByRole("link", { name: /Xem chi tiết đơn hàng/ })).toBeNull();
    expect(screen.getByText("Giao dịch không hợp lệ").className).toContain(
      "sf-muted",
    );
    expect(container.innerHTML).not.toMatch(
      /\b(?:text|bg|border|ring|divide|shadow)-(?:gray|slate)-\d/,
    );
  });

  it("tokens the loading state", () => {
    useVnpayCallbackQueryMock.mockReturnValue({
      isLoading: true,
      data: undefined,
    });

    const { container } = render(<VNPayReturnPage />);

    expect(
      screen.getByText("Đang xác thực kết quả thanh toán VNPAY..."),
    ).toBeTruthy();
    const spinner = container.querySelector("svg.animate-spin");
    expect(spinner?.getAttribute("class")).toContain("text-tenant-foreground");
    expect(spinner?.getAttribute("class")).not.toContain("text-tenant-primary");
    expect(screen.getByText("Vui lòng không đóng trình duyệt.").className).toContain(
      "sf-muted",
    );
    expect(container.firstElementChild?.className).toContain("sf-canvas");
    expect(container.innerHTML).not.toMatch(
      /\b(?:text|bg|border|ring|divide|shadow)-(?:gray|slate)-\d/,
    );
  });

  it("applies mobile-only layout and touch-target safeguards", () => {
    const { container } = render(<VNPayReturnPage />);

    const heading = screen.getByText("Thanh toán VNPAY thành công!");
    const card = heading.parentElement;
    expect(card?.className).toContain("max-sm:p-4");

    const orderBox = screen
      .getByText("Mã đơn hàng")
      .closest("div.bg-tenant-background");
    expect(orderBox?.className).toContain("max-sm:p-4");

    const home = screen.getByRole("link", { name: /Về trang chủ/ });
    expect(home.className).toContain("max-sm:min-h-14");

    const details = screen.getByRole("link", {
      name: /Xem chi tiết đơn hàng/,
    });
    expect(details.className).toContain("max-sm:min-h-12");

    expect(screen.getByText("ORD-1").className).toContain("break-all");
    expect(container.innerHTML).not.toMatch(
      /\b(?:text|bg|border|ring|divide)-white\b/,
    );
  });
});
