import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { Mock } from "vitest";
import { QueryClientProvider } from "@tanstack/react-query";
import customerApi from "@/lib/customerApi";
import { createTestQueryClient } from "../../support/test-utils";
import {
  useCancelCustomerOrderMutation,
  useCreateCustomerOrderRequestMutation,
  useCustomerOrderActionsQuery,
} from "@/features/customer-orders/queries";

vi.mock("@/lib/customerApi", () => ({
  default: { get: vi.fn(), post: vi.fn() },
}));

const customerGet = customerApi.get as unknown as Mock;
const customerPost = customerApi.post as unknown as Mock;

const makeWrapper = () => {
  const queryClient = createTestQueryClient();
  const Wrapper = ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  return { queryClient, Wrapper };
};

describe("customer order action queries", () => {
  beforeEach(() => {
    customerGet.mockReset();
    customerPost.mockReset();
  });

  it("loads actions for an order through the customer client", async () => {
    const actions = {
      can_cancel: true,
      can_request_return: true,
      can_request_refund: false,
      refundable_dong: 0,
      requests: [],
      returns: [],
      refunds: [],
      returnable_items: [{ order_item_id: 5, quantity: 2 }],
    };
    customerGet.mockResolvedValue({ data: { data: actions } });
    const { Wrapper } = makeWrapper();

    const { result } = renderHook(
      () => useCustomerOrderActionsQuery("ORD-1"),
      { wrapper: Wrapper },
    );

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(customerGet).toHaveBeenCalledWith(
      "/customer/orders/ORD-1/actions",
      { signal: expect.anything() },
    );
    expect(result.current.data).toEqual(actions);
  });

  it("does not request actions without an order number", () => {
    const { Wrapper } = makeWrapper();

    const { result } = renderHook(
      () => useCustomerOrderActionsQuery(null),
      { wrapper: Wrapper },
    );

    expect(result.current.fetchStatus).toBe("idle");
    expect(customerGet).not.toHaveBeenCalled();
  });

  it("posts cancellation and invalidates customer order queries", async () => {
    customerPost.mockResolvedValue({ data: { data: { status: "cancelled" } } });
    const { queryClient, Wrapper } = makeWrapper();
    const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

    const { result } = renderHook(() => useCancelCustomerOrderMutation(), {
      wrapper: Wrapper,
    });

    await act(async () => {
      await result.current.mutateAsync("ORD-1");
    });

    expect(customerPost).toHaveBeenCalledWith("/customer/orders/ORD-1/cancel");
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: ["customer", "orders"],
    });
  });

  it("posts a request body without the order number and invalidates", async () => {
    customerPost.mockResolvedValue({ data: { data: { id: 9 } } });
    const { queryClient, Wrapper } = makeWrapper();
    const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

    const { result } = renderHook(
      () => useCreateCustomerOrderRequestMutation(),
      { wrapper: Wrapper },
    );

    await act(async () => {
      await result.current.mutateAsync({
        orderNumber: "ORD-1",
        type: "refund",
        reason: "Thừa tiền",
        amount_dong: 50000,
        idempotency_key: "key-1",
      });
    });

    expect(customerPost).toHaveBeenCalledWith(
      "/customer/orders/ORD-1/requests",
      {
        type: "refund",
        reason: "Thừa tiền",
        amount_dong: 50000,
        idempotency_key: "key-1",
      },
    );
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: ["customer", "orders"],
    });
  });
});
