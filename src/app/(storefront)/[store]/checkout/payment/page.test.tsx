import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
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
  }: {
    href: string;
    children: React.ReactNode;
  }) => <a href={href}>{children}</a>,
}));

vi.mock("next/image", () => ({
  default: (props: { alt: string }) => (
    <span role="img" aria-label={props.alt} />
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
});
