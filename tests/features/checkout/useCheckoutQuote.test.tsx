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

const quoteResponse = (token: string) => ({ data: { data: { token } } });

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

beforeEach(() => {
  vi.resetAllMocks();
  localStorage.setItem("cart_session_id", "session-test");
});
describe("useCheckoutQuote", () => {
  it("fetches the server-authoritative base quote once when the cart is ready", async () => {
    postRequest.mockResolvedValue(quoteResponse("quote-1"));

    const { result, rerender } = renderHook(() => useCheckoutQuote(options()), {
      wrapper: QueryWrapper,
    });

    await waitFor(() =>
      expect(result.current.activeQuote?.token).toBe("quote-1"),
    );
    expect(postRequest).toHaveBeenCalledTimes(1);
    expect(postRequest).toHaveBeenCalledWith("/checkout/quote", {
      session_id: "session-test",
      coupon_code: null,
    });

    rerender();
    expect(postRequest).toHaveBeenCalledTimes(1);
  });

  it("uses current guest contact when applying or rechecking the same code", async () => {
    postRequest.mockResolvedValue(quoteResponse("quote"));
    let contact: { customer_email?: string; customer_phone?: string } = {};
    const { result } = renderHook(() => useCheckoutQuote(options({ readContact: () => contact })), { wrapper: QueryWrapper });
    await waitFor(() => expect(result.current.activeQuote?.token).toBe("quote"));
    contact = { customer_email: "guest@example.test", customer_phone: "0901234567" };
    await act(async () => { await result.current.refreshQuote("LIMITED"); });
    expect(postRequest).toHaveBeenLastCalledWith("/checkout/quote", {
      session_id: "session-test", coupon_code: "LIMITED", ...contact,
    });
    contact = { customer_email: "guest2@example.test", customer_phone: "0901234567" };
    await act(async () => { await result.current.refreshQuote("LIMITED"); });
    expect(postRequest).toHaveBeenCalledTimes(3);
    expect(postRequest).toHaveBeenLastCalledWith("/checkout/quote", {
      session_id: "session-test", coupon_code: "LIMITED", ...contact,
    });
  });

  it("does not request a quote without a cart session or before the cart is ready", async () => {
    postRequest.mockResolvedValue(quoteResponse("quote-1"));

    localStorage.removeItem("cart_session_id");
    const missingSession = renderHook(() => useCheckoutQuote(options()), {
      wrapper: QueryWrapper,
    });
    await act(async () => {
      await Promise.resolve();
    });
    expect(postRequest).not.toHaveBeenCalled();
    missingSession.unmount();

    const notReady = renderHook(
      () => useCheckoutQuote(options({ cartReady: false })),
      { wrapper: QueryWrapper },
    );
    await act(async () => {
      await Promise.resolve();
    });
    expect(postRequest).not.toHaveBeenCalled();
    notReady.unmount();
  });
  it("keeps the base quote and sends no requests while the draft coupon is typed, pasted or cleared", async () => {
    postRequest.mockResolvedValue(quoteResponse("quote-1"));

    const { result } = renderHook(() => useCheckoutQuote(options()), {
      wrapper: QueryWrapper,
    });
    await waitFor(() =>
      expect(result.current.activeQuote?.token).toBe("quote-1"),
    );

    for (const draft of ["z", "zz", "ZZQ", "ZZQ paste", ""]) {
      act(() => {
        result.current.setCouponInput(draft);
      });
      expect(result.current.activeQuote?.token).toBe("quote-1");
    }
    expect(result.current.couponCode).toBe("");
    expect(result.current.appliedCouponCode).toBeNull();
    expect(postRequest).toHaveBeenCalledTimes(1);
  });
  it("applies a coupon only on explicit apply and ignores duplicate apply calls in flight", async () => {
    let resolveCoupon: (value: unknown) => void = () => {};
    let calls = 0;
    postRequest.mockImplementation(() => {
      calls += 1;
      if (calls === 1) return Promise.resolve(quoteResponse("quote-1"));
      return new Promise((resolve) => {
        resolveCoupon = resolve;
      });
    });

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
    expect(result.current.activeQuote?.token).toBe("quote-1");
    expect(postRequest).toHaveBeenCalledTimes(1);

    let first = Promise.resolve();
    act(() => {
      first = result.current.refreshQuote();
      void result.current.refreshQuote();
    });

    await waitFor(() => expect(postRequest).toHaveBeenCalledTimes(2));
    expect(postRequest).toHaveBeenLastCalledWith("/checkout/quote", {
      session_id: "session-test",
      coupon_code: "SAVE10",
    });
    expect(result.current.quotePending).toBe(true);

    await act(async () => {
      resolveCoupon(quoteResponse("quote-2"));
      await first;
    });

    expect(result.current.activeQuote?.token).toBe("quote-2");
    expect(result.current.appliedCouponCode).toBe("SAVE10");
    expect(result.current.quotePending).toBe(false);

    await act(async () => {
      await result.current.refreshQuote();
    });
    expect(postRequest).toHaveBeenCalledTimes(2);
  });
  it("requests a fresh base quote with coupon null when clearing an applied coupon", async () => {
    postRequest
      .mockResolvedValueOnce(quoteResponse("quote-1"))
      .mockResolvedValueOnce(quoteResponse("quote-2"))
      .mockResolvedValueOnce(quoteResponse("quote-3"));

    const { result } = renderHook(() => useCheckoutQuote(options()), {
      wrapper: QueryWrapper,
    });
    await waitFor(() =>
      expect(result.current.activeQuote?.token).toBe("quote-1"),
    );

    act(() => {
      result.current.setCouponInput("save10");
    });
    await act(async () => {
      await result.current.refreshQuote();
    });
    expect(result.current.activeQuote?.token).toBe("quote-2");
    expect(result.current.appliedCouponCode).toBe("SAVE10");
    expect(postRequest).toHaveBeenCalledTimes(2);

    act(() => {
      result.current.setCouponInput("");
    });
    expect(result.current.activeQuote?.token).toBe("quote-2");
    expect(postRequest).toHaveBeenCalledTimes(2);

    await act(async () => {
      await result.current.refreshQuote();
    });

    expect(result.current.appliedCouponCode).toBeNull();
    expect(result.current.activeQuote?.token).toBe("quote-3");
    expect(postRequest).toHaveBeenCalledTimes(3);
    expect(postRequest).toHaveBeenLastCalledWith("/checkout/quote", {
      session_id: "session-test",
      coupon_code: null,
    });

    await act(async () => {
      await result.current.refreshQuote();
    });
    expect(postRequest).toHaveBeenCalledTimes(3);
  });

  it("clears an applied quote and fetches fresh base totals when the cart becomes ready again", async () => {
    postRequest
      .mockResolvedValueOnce(quoteResponse("quote-1"))
      .mockResolvedValueOnce(quoteResponse("quote-2"))
      .mockResolvedValueOnce(quoteResponse("quote-3"));

    const { result, rerender } = renderHook(
      (props: UseCheckoutQuoteOptions) => useCheckoutQuote(props),
      { initialProps: options(), wrapper: QueryWrapper },
    );
    await waitFor(() =>
      expect(result.current.activeQuote?.token).toBe("quote-1"),
    );

    act(() => {
      result.current.setCouponInput("save10");
    });
    await act(async () => {
      await result.current.refreshQuote();
    });
    expect(result.current.activeQuote?.token).toBe("quote-2");
    expect(result.current.appliedCouponCode).toBe("SAVE10");

    rerender(options({ cartReady: false }));
    await waitFor(() => expect(result.current.activeQuote).toBeNull());
    expect(result.current.appliedCouponCode).toBeNull();

    rerender(options({ cartReady: true }));
    await waitFor(() =>
      expect(result.current.activeQuote?.token).toBe("quote-3"),
    );
    expect(result.current.appliedCouponCode).toBeNull();
    expect(postRequest).toHaveBeenCalledTimes(3);
    expect(postRequest).toHaveBeenLastCalledWith("/checkout/quote", {
      session_id: "session-test",
      coupon_code: null,
    });
  });

  it("invalidates a pending coupon request after a cart change even if the refresh fails", async () => {
    let resolveCoupon: (value: unknown) => void = () => {};
    let calls = 0;
    postRequest.mockImplementation(() => {
      calls += 1;
      if (calls === 1) return Promise.resolve(quoteResponse("quote-1"));
      if (calls === 2) {
        return new Promise((resolve) => {
          resolveCoupon = resolve;
        });
      }
      return Promise.reject({
        response: { status: 422, data: { message: "Giỏ hàng đã thay đổi." } },
      });
    });

    const { result, rerender } = renderHook(
      (props: UseCheckoutQuoteOptions) => useCheckoutQuote(props),
      { initialProps: options(), wrapper: QueryWrapper },
    );
    await waitFor(() =>
      expect(result.current.activeQuote?.token).toBe("quote-1"),
    );

    act(() => {
      result.current.setCouponInput("save10");
    });
    let pendingApply: Promise<void> = Promise.resolve();
    act(() => {
      pendingApply = result.current.refreshQuote();
    });
    await waitFor(() => expect(postRequest).toHaveBeenCalledTimes(2));

    rerender(options({ cartReady: false }));
    await waitFor(() => expect(result.current.activeQuote).toBeNull());
    expect(result.current.appliedCouponCode).toBeNull();

    rerender(options({ cartReady: true }));
    await waitFor(() => expect(postRequest).toHaveBeenCalledTimes(3));
    await waitFor(() =>
      expect(result.current.activeQuoteError).toBe("Giỏ hàng đã thay đổi."),
    );
    expect(result.current.activeQuote).toBeNull();
    expect(result.current.appliedCouponCode).toBeNull();

    await act(async () => {
      resolveCoupon(quoteResponse("quote-coupon"));
      await pendingApply;
    });
    expect(result.current.activeQuote).toBeNull();
    expect(result.current.appliedCouponCode).toBeNull();
    expect(result.current.activeQuoteError).toBe("Giỏ hàng đã thay đổi.");
  });

  it("invalidates the previous quote when the buy session changes", async () => {
    postRequest
      .mockResolvedValueOnce(quoteResponse("quote-1"))
      .mockRejectedValueOnce({
        response: { status: 422, data: { message: "Phiên giỏ không hợp lệ." } },
      });

    const { result, rerender } = renderHook(
      (props: UseCheckoutQuoteOptions) => useCheckoutQuote(props),
      { initialProps: options({ buySession: "buy-1" }), wrapper: QueryWrapper },
    );
    await waitFor(() =>
      expect(result.current.activeQuote?.token).toBe("quote-1"),
    );

    rerender(options({ buySession: "buy-2" }));
    await waitFor(() =>
      expect(result.current.activeQuoteError).toBe("Phiên giỏ không hợp lệ."),
    );
    expect(result.current.activeQuote).toBeNull();
    expect(result.current.appliedCouponCode).toBeNull();
    expect(postRequest).toHaveBeenCalledTimes(2);
    expect(postRequest).toHaveBeenLastCalledWith("/checkout/quote", {
      session_id: "buy-2",
      coupon_code: null,
    });
  });
  it("shows the server 422 message for an invalid coupon and keeps the previous quote", async () => {
    postRequest
      .mockResolvedValueOnce(quoteResponse("quote-1"))
      .mockRejectedValueOnce({
        response: {
          status: 422,
          data: {
            message: 'Mã giảm giá "ZZQ" không tồn tại.',
            code: "discount_unknown",
          },
        },
      });

    const { result } = renderHook(() => useCheckoutQuote(options()), {
      wrapper: QueryWrapper,
    });
    await waitFor(() =>
      expect(result.current.activeQuote?.token).toBe("quote-1"),
    );

    act(() => {
      result.current.setCouponInput("zzq");
    });
    await act(async () => {
      await result.current.refreshQuote();
    });

    expect(result.current.activeQuote?.token).toBe("quote-1");
    expect(result.current.appliedCouponCode).toBeNull();
    expect(result.current.activeQuoteError).toBe(
      'Mã giảm giá "ZZQ" không tồn tại.',
    );
  });

  it("uses an actionable fallback when a quote 422 has no message", async () => {
    postRequest
      .mockResolvedValueOnce(quoteResponse("quote-1"))
      .mockRejectedValueOnce({ response: { status: 422, data: {} } });

    const { result } = renderHook(() => useCheckoutQuote(options()), {
      wrapper: QueryWrapper,
    });
    await waitFor(() =>
      expect(result.current.activeQuote?.token).toBe("quote-1"),
    );

    act(() => {
      result.current.setCouponInput("BAD");
    });
    await act(async () => {
      await result.current.refreshQuote();
    });

    expect(result.current.activeQuoteError).toBe(
      "Không thể áp dụng mã giảm giá. Vui lòng kiểm tra lại mã hoặc xóa mã để dùng giá gốc.",
    );
  });
  it("ignores a late base quote response after a coupon quote became active", async () => {
    let resolveBase: (value: unknown) => void = () => {};
    let calls = 0;
    postRequest.mockImplementation(
      (_url: string, body: { coupon_code: string | null }) => {
        calls += 1;
        if (calls === 1) {
          return new Promise((resolve) => {
            resolveBase = resolve;
          });
        }
        return Promise.resolve(
          quoteResponse(body.coupon_code === "SAVE10" ? "quote-2" : "quote-1"),
        );
      },
    );

    const { result } = renderHook(() => useCheckoutQuote(options()), {
      wrapper: QueryWrapper,
    });
    await waitFor(() => expect(postRequest).toHaveBeenCalledTimes(1));

    act(() => {
      result.current.setCouponInput("save10");
    });
    await act(async () => {
      await result.current.refreshQuote();
    });
    expect(result.current.activeQuote?.token).toBe("quote-2");

    await act(async () => {
      resolveBase(quoteResponse("quote-1"));
      await Promise.resolve();
    });

    expect(result.current.activeQuote?.token).toBe("quote-2");
    expect(result.current.appliedCouponCode).toBe("SAVE10");
  });
  it("adopts a repriced quote, shows the notice and rotates the idempotency key", async () => {
    postRequest.mockResolvedValue(quoteResponse("quote-1"));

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
    postRequest.mockResolvedValue(quoteResponse("quote-1"));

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
  it("applies the suggested code instead of a different draft and preserves the old quote if the suggestion expires", async () => {
    const suggestion = { code: "BEST", amount_dong: 200 };
    postRequest
      .mockResolvedValueOnce({ data: { data: { token: "base", recommended_coupon: suggestion } } })
      .mockResolvedValueOnce({ data: { data: { token: "private", recommended_coupon: suggestion } } })
      .mockRejectedValueOnce({ response: { status: 422, data: { code: "discount_expired", message: "Mã đã hết hạn." } } });
    const { result } = renderHook(() => useCheckoutQuote(options()), { wrapper: QueryWrapper });
    await waitFor(() => expect(result.current.activeQuote?.token).toBe("base"));
    act(() => result.current.setCouponInput("VIP"));
    await act(async () => { await result.current.refreshQuote(); });
    await act(async () => { await result.current.refreshQuote("BEST"); });
    expect(postRequest).toHaveBeenLastCalledWith("/checkout/quote", { session_id: "session-test", coupon_code: "BEST" });
    expect(result.current.activeQuote?.token).toBe("private");
    expect(result.current.activeQuote?.recommended_coupon).toBeNull();
    expect(result.current.appliedCouponCode).toBe("VIP");
    expect(result.current.couponCode).toBe("VIP");
    expect(result.current.activeQuoteError).toBe("Mã đã hết hạn.");
  });

  it("reprices the same explicit coupon on cart changes, and does not retain it across customer changes", async () => {
    for (const token of ["base", "applied", "changed", "guest"]) postRequest.mockResolvedValueOnce(quoteResponse(token));
    const { result, rerender } = renderHook((props: UseCheckoutQuoteOptions) => useCheckoutQuote(props), {
      initialProps: options({ cartKey: "1 item", customerKey: "user1" }), wrapper: QueryWrapper,
    });
    await waitFor(() => expect(result.current.activeQuote?.token).toBe("base"));
    await act(async () => { await result.current.refreshQuote("BEST"); });
    expect(result.current.couponCode).toBe("BEST");
    rerender(options({ cartKey: "2 items", customerKey: "user1" }));
    await waitFor(() => expect(result.current.activeQuote?.token).toBe("changed"));
    expect(postRequest).toHaveBeenLastCalledWith("/checkout/quote", { session_id: "session-test", coupon_code: "BEST" });
    rerender(options({ cartKey: "2 items", customerKey: "guest" }));
    await waitFor(() => expect(result.current.activeQuote?.token).toBe("guest"));
    expect(result.current.appliedCouponCode).toBeNull();
    expect(postRequest).toHaveBeenLastCalledWith("/checkout/quote", { session_id: "session-test", coupon_code: null });
  });
});
