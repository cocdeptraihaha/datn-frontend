import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Mock } from "vitest";
import api from "@/lib/api";
import { QueryWrapper } from "../../support/test-utils";
import type { CheckoutFormValues } from "@/lib/auth-storefront-schema";
import type { AddressValue } from "@/lib/provinces";
import type { CheckoutQuote } from "@/features/checkout/queries";
import {
  useCheckoutSubmit,
  type UseCheckoutSubmitOptions,
} from "@/features/checkout/useCheckoutSubmit";

const { push } = vi.hoisted(() => ({ push: vi.fn() }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace: vi.fn() }),
}));
vi.mock("@/lib/api", () => ({
  default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() },
}));
vi.mock("@/lib/customerApi", () => ({
  default: { get: vi.fn(), post: vi.fn() },
  getCustomerToken: vi.fn(),
}));

const postRequest = api.post as unknown as Mock;

const values: CheckoutFormValues = {
  name: "Nguyễn Văn A",
  phone: "090 123 4567",
  email: "",
  notes: "",
};

const shipAddress: AddressValue = {
  street: "12 Lê Lợi",
  provinceCode: 79,
  provinceName: "Thành phố Hồ Chí Minh",
  wardCode: 26743,
  wardName: "Phường Bến Thành",
};

const baseOptions = (
  overrides: Partial<UseCheckoutSubmitOptions> = {},
): UseCheckoutSubmitOptions => {
  const base: UseCheckoutSubmitOptions = {
    buySession: null,
    salesBlocked: false,
    suspensionMessage: "Cửa hàng đang tạm dừng nhận đơn.",
    effectivePaymentMethod: "cod",
    syncing: false,
    shipAddress,
    setAddressErrors: vi.fn(),
    setFormError: vi.fn(),
    setError: vi.fn(),
    activeQuote: { token: "quote-1" } as CheckoutQuote,
    adoptStaleQuote: vi.fn(),
    markQuoteExpired: vi.fn(),
    idempotencyKey: "key-1",
    couponCode: "SAVE10",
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
  sessionStorage.clear();
});

describe("useCheckoutSubmit", () => {
  it("ignores a duplicate submit while the order request is in flight", async () => {
    let resolveOrder: (value: unknown) => void = () => {};
    postRequest.mockReturnValue(
      new Promise((resolve) => {
        resolveOrder = resolve;
      }),
    );

    const { result } = renderHook(
      () => useCheckoutSubmit(baseOptions()),
      { wrapper: QueryWrapper },
    );

    let first = Promise.resolve();
    let second = Promise.resolve();
    act(() => {
      first = result.current.onValidSubmit(values);
      second = result.current.onValidSubmit(values);
    });

    await waitFor(() =>
      expect(
        postRequest.mock.calls.filter(([url]) => url === "/checkout"),
      ).toHaveLength(1),
    );

    resolveOrder({ data: { data: { order_number: "ORD-1" } } });
    await act(async () => {
      await Promise.all([first, second]);
    });

    expect(push).toHaveBeenCalledTimes(1);
    expect(push).toHaveBeenCalledWith(
      "/checkout/success?order_number=ORD-1",
    );
  });

  it("marks the quote expired instead of placing an order and allows a retry", async () => {
    postRequest
      .mockRejectedValueOnce({
        response: { status: 409, data: { code: "quote_expired" } },
      })
      .mockResolvedValueOnce({ data: { data: { order_number: "ORD-2" } } });
    const options = baseOptions();

    const { result } = renderHook(() => useCheckoutSubmit(options), {
      wrapper: QueryWrapper,
    });

    await act(async () => {
      await result.current.onValidSubmit(values);
    });

    expect(options.markQuoteExpired).toHaveBeenCalledTimes(1);
    expect(options.adoptStaleQuote).not.toHaveBeenCalled();
    expect(push).not.toHaveBeenCalled();

    await act(async () => {
      await result.current.onValidSubmit(values);
    });

    expect(options.markQuoteExpired).toHaveBeenCalledTimes(1);
    expect(postRequest).toHaveBeenCalledTimes(2);
    expect(push).toHaveBeenCalledWith(
      "/checkout/success?order_number=ORD-2",
    );
  });

  it("adopts a stale quote and requires a second confirmation", async () => {
    postRequest.mockRejectedValue({
      response: {
        status: 409,
        data: {
          code: "quote_stale",
          data: { token: "quote-2" },
        },
      },
    });
    const options = baseOptions();

    const { result } = renderHook(() => useCheckoutSubmit(options), {
      wrapper: QueryWrapper,
    });

    await act(async () => {
      await result.current.onValidSubmit(values);
    });

    expect(options.adoptStaleQuote).toHaveBeenCalledWith({ token: "quote-2" });
    expect(options.markQuoteExpired).not.toHaveBeenCalled();
    expect(push).not.toHaveBeenCalled();
  });

  it("refuses to submit before the shown quote is available", async () => {
    const options = baseOptions({ activeQuote: null });

    const { result } = renderHook(() => useCheckoutSubmit(options), {
      wrapper: QueryWrapper,
    });

    await act(async () => {
      await result.current.onValidSubmit(values);
    });

    expect(options.setFormError).toHaveBeenCalledWith(
      "Đang tải giá đơn hàng. Vui lòng đợi giá hiển thị rồi xác nhận.",
    );
    expect(postRequest).not.toHaveBeenCalled();
  });

  it("shows an error without navigating or storing a token when banking response has no payment token", async () => {
    postRequest.mockResolvedValue({
      data: { data: { order_number: "ORD-NOTOKEN" } },
    });
    const options = baseOptions({ effectivePaymentMethod: "banking" });

    const { result } = renderHook(() => useCheckoutSubmit(options), {
      wrapper: QueryWrapper,
    });

    await act(async () => {
      await result.current.onValidSubmit(values);
    });

    expect(postRequest).toHaveBeenCalledTimes(1);
    expect(postRequest.mock.calls[0][1]).toMatchObject({
      payment_method: "banking",
      quote_token: "quote-1",
    });
    expect(options.setFormError).toHaveBeenCalledWith(
      "Không thể khởi tạo thanh toán chuyển khoản. Vui lòng thử lại.",
    );
    expect(push).not.toHaveBeenCalled();
    expect(sessionStorage.getItem("sepay_payment_token:ORD-NOTOKEN")).toBeNull();
  });
});
