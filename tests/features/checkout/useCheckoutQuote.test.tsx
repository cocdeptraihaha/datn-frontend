import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Mock } from "vitest";
import api from "@/lib/api";
import { QueryWrapper } from "../../support/test-utils";
import { useCheckoutQuote, type UseCheckoutQuoteOptions } from "@/features/checkout/useCheckoutQuote";

vi.mock("@/lib/api", () => ({
  default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() },
}));
vi.mock("@/lib/customerApi", () => ({
  default: { get: vi.fn(), post: vi.fn() },
  getCustomerToken: vi.fn(),
}));

const postRequest = api.post as unknown as Mock;

const options = (
  overrides: Partial<UseCheckoutQuoteOptions> = {},
): UseCheckoutQuoteOptions => {
  const base: UseCheckoutQuoteOptions = {
    cartReady: true,
    salesBlocked: false,
    buySession: null,
    suspensionMessage: "Cửa hàng đang tạm dừng nhận đơn.",
  };
  return Object.assign(base, overrides);
};

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

beforeEach(() => {
  vi.resetAllMocks();
  localStorage.setItem("cart_session_id", "session-test");
});

describe("useCheckoutQuote", () => {
  it("fetches the server-authoritative quote when the cart is ready", async () => {
    postRequest.mockResolvedValue({ data: { data: { token: "quote-1" } } });

    const { result } = renderHook(() => useCheckoutQuote(options()), {
      wrapper: QueryWrapper,
    });

    await waitFor(() =>
      expect(result.current.activeQuote?.token).toBe("quote-1"),
    );
    expect(postRequest).toHaveBeenCalledWith("/checkout/quote", {
      session_id: "session-test",
      coupon_code: null,
    });
  });

  it("uppercases coupon input, clears the shown quote and refetches with the coupon", async () => {
    postRequest.mockImplementation((_url: string, body: { coupon_code: string | null }) =>
      Promise.resolve({
        data: {
          data: {
            token: body.coupon_code === "SAVE10" ? "quote-2" : "quote-1",
          },
        },
      }),
    );

    const { result } = renderHook(() => useCheckoutQuote(options()), {
      wrapper: QueryWrapper,
    });
    await waitFor(() =>
      expect(result.current.activeQuote?.token).toBe("quote-1"),
    );

    act(() => {
      result.current.setCouponInput("save10");
    });

    expect(result.current.couponCode).toBe("SAVE10");
    expect(result.current.activeQuote).toBeNull();
    await waitFor(() =>
      expect(result.current.activeQuote?.token).toBe("quote-2"),
    );
    expect(postRequest).toHaveBeenLastCalledWith("/checkout/quote", {
      session_id: "session-test",
      coupon_code: "SAVE10",
    });
  });

  it("adopts a repriced quote, shows the notice and rotates the idempotency key", async () => {
    postRequest.mockResolvedValue({ data: { data: { token: "quote-1" } } });

    const { result } = renderHook(() => useCheckoutQuote(options()), {
      wrapper: QueryWrapper,
    });
    await waitFor(() =>
      expect(result.current.activeQuote?.token).toBe("quote-1"),
    );
    const firstKey = result.current.idempotencyKey;

    act(() => {
      result.current.adoptStaleQuote({ token: "quote-2" } as never);
    });

    expect(result.current.activeQuote?.token).toBe("quote-2");
    expect(result.current.repriceNotice).toContain(
      "Giá hoặc khuyến mãi vừa thay đổi",
    );
    expect(result.current.idempotencyKey).not.toBe(firstKey);
  });

  it("clears an expired quote and rotates the key without placing an order", async () => {
    postRequest.mockResolvedValue({ data: { data: { token: "quote-1" } } });

    const { result } = renderHook(() => useCheckoutQuote(options()), {
      wrapper: QueryWrapper,
    });
    await waitFor(() =>
      expect(result.current.activeQuote?.token).toBe("quote-1"),
    );
    const firstKey = result.current.idempotencyKey;

    act(() => {
      result.current.markQuoteExpired();
    });

    expect(result.current.activeQuote).toBeNull();
    expect(result.current.repriceNotice).toContain("Phiên giá đã hết hạn");
    expect(result.current.idempotencyKey).not.toBe(firstKey);
  });

  it("blocks refreshing a quote while sales are suspended", async () => {
    const { result } = renderHook(
      () => useCheckoutQuote(options({ cartReady: false, salesBlocked: true })),
      { wrapper: QueryWrapper },
    );

    await act(async () => {
      await result.current.refreshQuote();
    });

    expect(result.current.activeQuote).toBeNull();
    expect(result.current.activeQuoteError).toBe(
      "Cửa hàng đang tạm dừng nhận đơn.",
    );
    expect(postRequest).not.toHaveBeenCalled();
  });

  it("keeps the quote error message when applying a coupon fails", async () => {
    postRequest.mockRejectedValue({
      response: {
        status: 422,
        data: { message: "Mã giảm giá không hợp lệ." },
      },
    });

    const { result } = renderHook(
      () => useCheckoutQuote(options({ cartReady: false })),
      { wrapper: QueryWrapper },
    );

    await act(async () => {
      await result.current.refreshQuote();
    });

    expect(result.current.activeQuote).toBeNull();
    expect(result.current.activeQuoteError).toBe("Mã giảm giá không hợp lệ.");
  });
});
