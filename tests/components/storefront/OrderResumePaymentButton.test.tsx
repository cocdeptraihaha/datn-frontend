import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Mock } from "vitest";
import customerApi from "@/lib/customerApi";
import { OrderResumePaymentButton } from "@/components/storefront/OrderResumePaymentButton";

const { routerMock } = vi.hoisted(() => ({
  routerMock: { push: vi.fn() },
}));

vi.mock("next/navigation", () => ({
  useRouter: () => routerMock,
}));

vi.mock("@/lib/customerApi", () => ({
  default: { post: vi.fn(), get: vi.fn() },
}));

const postRequest = customerApi.post as unknown as Mock;
const TOKEN = "b".repeat(64);

const pendingBankingOrder = {
  id: 42,
  order_number: "ORD-42",
  status: "open",
  financial_status: "pending",
  fulfillment_status: "unfulfilled",
  grand_total: 240000,
  created_at: "2026-12-18T10:00:00Z",
  payment_method: "banking",
};

describe("OrderResumePaymentButton", () => {
  beforeEach(() => {
    postRequest.mockReset();
    routerMock.push.mockReset();
    window.sessionStorage.clear();
  });

  afterEach(() => {
    cleanup();
    window.sessionStorage.clear();
  });

  it("renders only for pending banking orders", () => {
    const { container, rerender } = render(
      <OrderResumePaymentButton order={pendingBankingOrder} />,
    );
    expect(
      screen.getByRole("button", { name: "Tiếp tục thanh toán" }),
    ).toBeTruthy();

    rerender(
      <OrderResumePaymentButton
        order={{ ...pendingBankingOrder, payment_method: "cod" }}
      />,
    );
    expect(container.innerHTML).toBe("");

    rerender(
      <OrderResumePaymentButton
        order={{ ...pendingBankingOrder, financial_status: "paid" }}
      />,
    );
    expect(container.innerHTML).toBe("");
  });

  it("resumes the customer order, stores the token and navigates without leaking it", async () => {
    postRequest.mockResolvedValue({
      data: {
        data: { order_number: "ORD-42" },
        meta: { bank_hub_payment_token: TOKEN },
      },
    });

    render(<OrderResumePaymentButton order={pendingBankingOrder} />);
    fireEvent.click(
      screen.getByRole("button", { name: "Tiếp tục thanh toán" }),
    );

    await waitFor(() =>
      expect(postRequest).toHaveBeenCalledWith(
        "/customer/orders/42/payment/resume",
      ),
    );
    await waitFor(() =>
      expect(routerMock.push).toHaveBeenCalledWith(
        "/checkout/payment?order_number=ORD-42",
      ),
    );
    expect(routerMock.push.mock.calls[0][0]).not.toContain(TOKEN);
    expect(window.sessionStorage.getItem("sepay_payment_token:ORD-42")).toBe(
      TOKEN,
    );
  });

  it("shows a logged error and does not navigate when the response has no token", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    postRequest.mockResolvedValue({ data: { data: { order_number: "ORD-42" } } });

    render(<OrderResumePaymentButton order={pendingBankingOrder} />);
    fireEvent.click(
      screen.getByRole("button", { name: "Tiếp tục thanh toán" }),
    );

    expect(
      await screen.findByText(
        "Không thể tiếp tục thanh toán đơn này. Vui lòng thử lại.",
      ),
    ).toBeTruthy();
    expect(errorSpy).toHaveBeenCalledWith(
      "customer payment resume failed",
      "MISSING_PAYMENT_TOKEN",
    );
    expect(routerMock.push).not.toHaveBeenCalled();
    expect(window.sessionStorage.length).toBe(0);
  });

  it("never logs raw Axios errors or authorization headers on resume failure", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    postRequest.mockRejectedValue({
      response: { status: 409, data: { code: "payment_expired" } },
      config: { headers: { Authorization: "Bearer secret-token" } },
    });

    render(<OrderResumePaymentButton order={pendingBankingOrder} />);
    fireEvent.click(
      screen.getByRole("button", { name: "Tiếp tục thanh toán" }),
    );

    expect(
      await screen.findByText(
        "Không thể tiếp tục thanh toán đơn này. Vui lòng thử lại.",
      ),
    ).toBeTruthy();
    expect(errorSpy).toHaveBeenCalledWith(
      "customer payment resume failed",
      "status 409 payment_expired",
    );
    expect(JSON.stringify(errorSpy.mock.calls)).not.toContain("secret-token");
  });
});
