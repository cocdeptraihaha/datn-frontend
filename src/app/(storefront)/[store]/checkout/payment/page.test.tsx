import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import type { Mock } from "vitest";
import api from "@/lib/api";
import { QueryWrapper } from "@/test-utils";
import CheckoutPaymentPage from "./page";

const { searchParamsMock } = vi.hoisted(() => ({
  searchParamsMock: { orderNumber: "ORD-1" as string | null },
}));

vi.mock("next/navigation", () => ({
  useSearchParams: () => ({
    get: (key: string) =>
      key === "order_number" ? searchParamsMock.orderNumber : null,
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

vi.mock("next/image", () => ({
  default: (props: { alt: string; className?: string }) => (
    <span role="img" aria-label={props.alt} className={props.className} />
  ),
}));

vi.mock("@/lib/api", () => ({
  default: { get: vi.fn(), post: vi.fn() },
}));

const getRequest = api.get as unknown as Mock;
const postRequest = api.post as unknown as Mock;

const TOKEN = "a".repeat(64);
const pendingStatus = (overrides: Record<string, unknown> = {}) => ({
  order_number: "ORD-1",
  status: "pending",
  qr_url: null,
  amount_vnd: 240000,
  bank_name: "MBBank",
  account_number: "0123456789",
  account_holder: "NGUYEN VAN A",
  transfer_code: "BH1XABCD",
  can_simulate: true,
  ...overrides,
});

describe("CheckoutPaymentPage simulation", () => {
  beforeEach(() => {
    searchParamsMock.orderNumber = "ORD-1";
    window.sessionStorage.setItem("sepay_payment_token:ORD-1", TOKEN);
    getRequest.mockReset();
    postRequest.mockReset();
  });

  afterEach(() => {
    cleanup();
    window.sessionStorage.clear();
  });

  it("keeps the payment token out of the URL and sends it as a header", async () => {
    getRequest.mockResolvedValue({ data: { data: pendingStatus() } });

    render(<CheckoutPaymentPage />, { wrapper: QueryWrapper });

    await screen.findByText("Chờ thanh toán");
    expect(getRequest).toHaveBeenCalledWith("/checkout/sepay-bank-hub/status", {
      headers: { "X-Payment-Token": TOKEN },
    });
    expect(window.location.search).not.toContain(TOKEN);
  });

  it("shows the simulation button only when can_simulate is true", async () => {
    getRequest.mockResolvedValue({
      data: { data: pendingStatus({ can_simulate: false }) },
    });

    render(<CheckoutPaymentPage />, { wrapper: QueryWrapper });

    await screen.findByText("Chờ thanh toán");
    expect(
      screen.queryByRole("button", { name: "Mô phỏng thanh toán" }),
    ).toBeNull();
  });
  it("disables the simulate button after an accepted request and keeps polling", async () => {
    getRequest.mockResolvedValue({ data: { data: pendingStatus() } });
    postRequest.mockResolvedValue({
      status: 202,
      data: { data: { accepted: true } },
    });

    render(<CheckoutPaymentPage />, { wrapper: QueryWrapper });

    const button = await screen.findByRole("button", {
      name: "Mô phỏng thanh toán",
    });
    fireEvent.click(button);

    await waitFor(() =>
      expect(postRequest).toHaveBeenCalledWith(
        "/checkout/sepay-bank-hub/simulate",
        { order_number: "ORD-1" },
        { headers: { "X-Payment-Token": TOKEN } },
      ),
    );

    const sent = await screen.findByRole("button", { name: "Đã gửi mô phỏng" });
    expect((sent as HTMLButtonElement).disabled).toBe(true);
    expect(
      await screen.findByText(
        "Đã gửi yêu cầu mô phỏng. Đang chờ SePay xác nhận giao dịch...",
      ),
    ).toBeTruthy();
    // Still pending: the 202 response never flips the page to paid.
    expect(screen.getByText("Chờ thanh toán")).toBeTruthy();
    expect(screen.queryByText("Đã thanh toán")).toBeNull();
  });
  it("surfaces a safe error and allows a recoverable retry", async () => {
    getRequest.mockResolvedValue({ data: { data: pendingStatus() } });
    postRequest.mockRejectedValueOnce(new Error("boom")).mockResolvedValueOnce({
      status: 202,
      data: { data: { accepted: true } },
    });

    render(<CheckoutPaymentPage />, { wrapper: QueryWrapper });

    fireEvent.click(
      await screen.findByRole("button", { name: "Mô phỏng thanh toán" }),
    );

    expect(
      await screen.findByText(
        "Không thể gửi yêu cầu mô phỏng. Vui lòng thử lại.",
      ),
    ).toBeTruthy();

    const retry = await screen.findByRole("button", {
      name: "Thử lại mô phỏng",
    });
    expect((retry as HTMLButtonElement).disabled).toBe(false);
    fireEvent.click(retry);

    await waitFor(() => expect(postRequest).toHaveBeenCalledTimes(2));
    expect(
      await screen.findByRole("button", { name: "Đã gửi mô phỏng" }),
    ).toBeTruthy();
  });

  it("uses tenant palette tokens for payment content while preserving status colors and QR contrast", async () => {
    getRequest.mockResolvedValue({
      data: {
        data: pendingStatus({ qr_url: "https://example.test/qr.png" }),
      },
    });

    const { container } = render(<CheckoutPaymentPage />, {
      wrapper: QueryWrapper,
    });

    await screen.findByText("Chờ thanh toán");

    const waitingBadge = screen.getByText("Đang chờ xác nhận");
    expect(waitingBadge.className).toContain("bg-amber-50");
    expect(waitingBadge.className).toContain("text-amber-700");

    const qr = screen.getByRole("img", { name: "Mã QR chuyển khoản" });
    expect(qr.className).toContain("bg-white");
    expect(qr.className).toContain("border-tenant-foreground/10");

    const code = screen.getByText("BH1XABCD");
    expect(code.className).toContain("bg-tenant-surface");
    expect(code.className).toContain("text-tenant-foreground");
    expect(code.className).not.toMatch(/bg-white|text-gray-/);

    const copy = screen.getByRole("button", { name: "Sao chép" });
    expect(copy.className).toContain("bg-tenant-primary");
    expect(copy.className).toContain("text-tenant-primary-foreground");
    expect(copy.className).toContain(
      "focus-visible:ring-offset-tenant-background",
    );

    const simulate = screen.getByRole("button", {
      name: "Mô phỏng thanh toán",
    });
    expect(simulate.className).toContain("bg-tenant-primary");
    expect(simulate.className).toContain("text-tenant-primary-foreground");
    expect(simulate.className).not.toContain("bg-sky-700");

    const home = screen.getByRole("link", { name: "Về trang chủ" });
    expect(home.className).toContain("bg-tenant-surface");
    expect(home.className).toContain("text-tenant-foreground");
    expect(home.className).toContain("border-tenant-foreground/10");

    expect(screen.getByText("Số tiền cần thanh toán").className).toContain(
      "sf-muted",
    );
    expect(container.innerHTML).not.toMatch(
      /\b(?:text|bg|border|ring|divide|shadow|from|via|to)-(?:gray|slate)-\d/,
    );
    expect(container.innerHTML).not.toMatch(/shadow-blue-500/);
  });

  it("tokens the loading, missing-QR and warning notice states with semantic statuses", async () => {
    getRequest.mockReturnValue(new Promise(() => {}));

    const loadingView = render(<CheckoutPaymentPage />, {
      wrapper: QueryWrapper,
    });

    const loadingStatus = await screen.findByRole("status");
    expect(loadingStatus.textContent).toContain(
      "Đang tải thông tin thanh toán...",
    );
    expect(loadingStatus.className).toContain("bg-tenant-surface");
    expect(loadingStatus.className).toContain("border-tenant-foreground/10");
    expect(loadingStatus.className).toContain("sf-muted");
    const spinner = loadingStatus.querySelector("span[aria-hidden='true']");
    expect(spinner?.className).toContain("border-tenant-foreground/20");
    expect(spinner?.className).toContain("border-t-tenant-foreground");
    expect(loadingView.container.innerHTML).not.toMatch(
      /\b(?:text|bg|border|ring|divide|shadow)-(?:gray|slate)-\d/,
    );
    cleanup();

    getRequest.mockResolvedValue({
      data: { data: pendingStatus({ can_simulate: false }) },
    });
    render(<CheckoutPaymentPage />, { wrapper: QueryWrapper });

    await screen.findByText("Chờ thanh toán");
    const emptyQr = screen.getByText(/Chưa có mã QR/);
    expect(emptyQr.className).toContain("bg-tenant-background");
    expect(emptyQr.className).toContain("border-tenant-foreground/20");
    expect(emptyQr.className).toContain("sf-muted");
    expect(emptyQr.className).not.toMatch(/gray-/);
    cleanup();

    searchParamsMock.orderNumber = null;
    const noticeView = render(<CheckoutPaymentPage />, {
      wrapper: QueryWrapper,
    });
    const notice = await screen.findByRole("alert");
    expect(notice.textContent).toContain("Thiếu mã đơn hàng");
    expect(notice.className).toContain("bg-amber-50");
    expect(notice.className).toContain("text-amber-900");
    const noticeHome = within(notice).getByRole("link", {
      name: "Về trang chủ",
    });
    expect(noticeHome.className).toContain("bg-amber-50");
    expect(noticeHome.className).not.toContain("bg-white");
    expect(noticeView.container.innerHTML).not.toMatch(
      /\b(?:text|bg|border|ring|divide|shadow)-(?:gray|slate)-\d/,
    );
  });

  it("keeps semantic emerald and rose status panels", async () => {
    getRequest.mockResolvedValue({
      data: { data: pendingStatus({ status: "paid", can_simulate: false }) },
    });
    render(<CheckoutPaymentPage />, { wrapper: QueryWrapper });

    await screen.findByText("Đã thanh toán");
    const paidPanel = screen
      .getByText("Thanh toán hoàn tất")
      .closest('[role="status"]');
    expect(paidPanel?.className).toContain("border-emerald-200");
    expect(paidPanel?.className).toContain("bg-emerald-50");
    expect(paidPanel?.className).toContain("text-emerald-900");
    cleanup();

    getRequest.mockResolvedValue({
      data: {
        data: pendingStatus({ status: "cancelled", can_simulate: false }),
      },
    });
    render(<CheckoutPaymentPage />, { wrapper: QueryWrapper });

    await screen.findByText("Đơn đã hủy");
    const cancelledPanel = screen.getByRole("alert");
    expect(cancelledPanel.className).toContain("border-rose-200");
    expect(cancelledPanel.className).toContain("bg-rose-50");
    expect(cancelledPanel.className).toContain("text-rose-900");
  });

  it("tokens the error notice and keeps its warning backing", async () => {
    getRequest.mockRejectedValue(new Error("ORDER_MISMATCH"));

    const { container } = render(<CheckoutPaymentPage />, {
      wrapper: QueryWrapper,
    });

    await screen.findByText("Thông tin thanh toán không khớp");
    const alert = screen.getByRole("alert");
    expect(alert.className).toContain("bg-rose-50");
    expect(alert.className).toContain("text-rose-900");
    const home = within(alert).getByRole("link", { name: "Về trang chủ" });
    expect(home.className).toContain("bg-rose-50");
    expect(home.className).not.toContain("bg-white");
    expect(container.innerHTML).not.toMatch(
      /\b(?:text|bg|border|ring|divide|shadow)-(?:gray|slate)-\d/,
    );
  });

  it("applies mobile-only readability and touch-target safeguards", async () => {
    getRequest.mockResolvedValue({
      data: { data: pendingStatus({ qr_url: "https://example.test/qr.png" }) },
    });

    render(<CheckoutPaymentPage />, { wrapper: QueryWrapper });
    await screen.findByText("Chờ thanh toán");

    const description = screen.getByText(/Quét mã VietQR/);
    expect(description.className).toContain("max-sm:text-base");

    const copy = screen.getByRole("button", { name: "Sao chép" });
    expect(copy.className).toContain("max-sm:min-h-12");
    expect(copy.className).toContain("max-sm:text-base");

    const simulate = screen.getByRole("button", { name: "Mô phỏng thanh toán" });
    expect(simulate.className).toContain("max-sm:min-h-12");

    const home = screen.getByRole("link", { name: "Về trang chủ" });
    expect(home.className).toContain("max-sm:min-h-12");
    expect(home.className).toContain("max-sm:text-base");
  });

  it("renders the expired state and hides simulation for an expired order", async () => {
    getRequest.mockResolvedValue({
      data: { data: pendingStatus({ status: "expired", can_simulate: true }) },
    });

    render(<CheckoutPaymentPage />, { wrapper: QueryWrapper });

    await screen.findByText("Đã hết hạn thanh toán");
    expect(screen.queryByText("Chờ thanh toán")).toBeNull();
    expect(
      screen.queryByRole("button", { name: "Mô phỏng thanh toán" }),
    ).toBeNull();
    expect(screen.getByRole("alert").className).toContain("bg-amber-50");
  });

  it("shows a countdown from expires_at and expires locally once the deadline passes", async () => {
    const future = new Date(Date.now() + 60_000).toISOString();
    getRequest.mockResolvedValue({
      data: { data: pendingStatus({ expires_at: future, can_simulate: false }) },
    });

    render(<CheckoutPaymentPage />, { wrapper: QueryWrapper });

    const timer = await screen.findByRole("timer");
    expect(timer.textContent).toContain("Thời gian còn lại");
    expect(timer.textContent).toMatch(/\d{2}:\d{2}/);
    cleanup();

    getRequest.mockResolvedValue({
      data: {
        data: pendingStatus({
          expires_at: new Date(Date.now() - 1_000).toISOString(),
          can_simulate: true,
        }),
      },
    });
    render(<CheckoutPaymentPage />, { wrapper: QueryWrapper });

    await screen.findByText("Đã hết hạn thanh toán");
    expect(screen.queryByText("Chờ thanh toán")).toBeNull();
    expect(
      screen.queryByRole("button", { name: "Mô phỏng thanh toán" }),
    ).toBeNull();
  });

  it("ignores repeated simulation clicks while the request is in flight", async () => {
    getRequest.mockResolvedValue({ data: { data: pendingStatus() } });
    postRequest.mockReturnValue(new Promise(() => {}));

    render(<CheckoutPaymentPage />, { wrapper: QueryWrapper });

    const button = await screen.findByRole("button", {
      name: "Mô phỏng thanh toán",
    });
    fireEvent.click(button);
    fireEvent.click(button);

    await waitFor(() => expect(postRequest).toHaveBeenCalledTimes(1));
    expect(postRequest).toHaveBeenCalledTimes(1);
  });
});
