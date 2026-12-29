import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { Mock } from "vitest";
import { QueryClientProvider } from "@tanstack/react-query";
import api from "@/lib/api";
import customerApi, { getCustomerToken } from "@/lib/customerApi";
import { queryKeys } from "@/lib/query-keys";
import { createTestQueryClient } from "../../support/test-utils";
import { useCheckoutMutation, useCheckoutQuoteMutation } from "@/features/checkout/queries";

vi.mock("@/lib/api", () => ({
  default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() },
}));
vi.mock("@/lib/customerApi", () => ({
  default: { get: vi.fn(), post: vi.fn() },
  getCustomerToken: vi.fn(),
}));

const postRequest = api.post as unknown as Mock;
const customerPost = customerApi.post as unknown as Mock;
const getCustomerTokenMock = getCustomerToken as unknown as Mock;

const makeWrapper = () => {
  const queryClient = createTestQueryClient();
  const Wrapper = ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  return { queryClient, Wrapper };
};

describe("checkout queries", () => {
  beforeEach(() => {
    postRequest.mockReset();
    customerPost.mockReset();
    getCustomerTokenMock.mockReset();
    getCustomerTokenMock.mockReturnValue(undefined);
  });

  it("checks out through the customer client and refreshes order history", async () => {
    getCustomerTokenMock.mockReturnValue("customer-token");
    customerPost.mockResolvedValue({ data: { order_number: "ORD-1" } });
    const { queryClient, Wrapper } = makeWrapper();
    queryClient.setQueryData(queryKeys.customerOrders, [{ id: 1 }]);

    const { result } = renderHook(() => useCheckoutMutation(), { wrapper: Wrapper });

    await act(async () => {
      await result.current.mutateAsync({
        session_id: "session-1",
        customer_name: "Khach",
        customer_phone: "0900000000",
        customer_email: "khach@example.test",
        shipping_address: { address: "1 Duong" },
        payment_method: "cod",
        notes: "",
        couponCode: null,
        quoteToken: null,
        idempotencyKey: "key-1",
      });
    });

    expect(customerPost).toHaveBeenCalledWith(
      "/checkout",
      expect.objectContaining({ session_id: "session-1" }),
      { headers: { "Idempotency-Key": "key-1" } },
    );
    expect(postRequest).not.toHaveBeenCalled();
    await waitFor(() =>
      expect(queryClient.getQueryState(queryKeys.customerOrders)?.isInvalidated).toBe(true),
    );
  });

  it("uses the guest client when no customer token exists and clears the cart", async () => {
    postRequest.mockResolvedValue({ data: { data: { order_number: "ORD-2" } } });
    const { queryClient, Wrapper } = makeWrapper();
    queryClient.setQueryData(queryKeys.cart, { data: { items: [{ id: 1 }] } });

    const { result } = renderHook(() => useCheckoutMutation(), { wrapper: Wrapper });

    await act(async () => {
      await result.current.mutateAsync({
        session_id: "session-2",
        customer_name: "Khach",
        customer_phone: "0900000000",
        customer_email: "guest@example.test",
        shipping_address: { address: "1 Duong" },
        payment_method: "cod",
        notes: null,
      });
    });

    expect(postRequest).toHaveBeenCalledWith(
      "/checkout",
      expect.objectContaining({ session_id: "session-2" }),
      undefined,
    );
    expect(customerPost).not.toHaveBeenCalled();
    expect(queryClient.getQueryData(queryKeys.cart)).toEqual({ data: { items: [] } });
  });

  it("sends authenticated customer context on quote as well as final order", async () => {
    getCustomerTokenMock.mockReturnValue("customer-token");
    customerPost.mockResolvedValue({ data: { data: { token: "quote-customer" } } });
    const { Wrapper } = makeWrapper();
    const { result } = renderHook(() => useCheckoutQuoteMutation(), { wrapper: Wrapper });
    await act(async () => {
      await result.current.mutateAsync({ session_id: "session-customer", coupon_code: "CUSTOMER",
        customer_email: "buyer@example.test", customer_phone: "0901234567" });
    });
    expect(customerPost).toHaveBeenCalledWith("/checkout/quote", {
      session_id: "session-customer",
      coupon_code: "CUSTOMER",
      customer_email: "buyer@example.test",
      customer_phone: "0901234567",
    });
    expect(postRequest).not.toHaveBeenCalled();
  });

  it("unwraps the server-authoritative quote", async () => {
    postRequest.mockResolvedValue({
      data: { data: { token: "quote-1", grand_total_dong: 100000 } },
    });
    const { Wrapper } = makeWrapper();

    const { result } = renderHook(() => useCheckoutQuoteMutation(), { wrapper: Wrapper });

    let quote: unknown;
    await act(async () => {
      quote = await result.current.mutateAsync({
        session_id: "session-1",
        coupon_code: "SAVE10",
      });
    });

    expect(postRequest).toHaveBeenCalledWith("/checkout/quote", {
      session_id: "session-1",
      coupon_code: "SAVE10",
    });
    expect(quote).toEqual({ token: "quote-1", grand_total_dong: 100000 });
  });
});
