import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import type { Mock } from "vitest";
import { QueryClientProvider } from "@tanstack/react-query";
import customerApi from "@/lib/customerApi";
import { createTestQueryClient } from "../../support/test-utils";
import { useCustomerOrdersQuery } from "@/features/customer-orders/queries";

vi.mock("@/lib/customerApi", () => ({
  default: { get: vi.fn(), post: vi.fn() },
  getCustomerToken: vi.fn(),
}));

const customerGet = customerApi.get as unknown as Mock;

const makeWrapper = () => {
  const queryClient = createTestQueryClient();
  const Wrapper = ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  return { Wrapper };
};

describe("customer order queries", () => {
  beforeEach(() => {
    customerGet.mockReset();
  });

  it("unwraps customer order history through the customer client", async () => {
    customerGet.mockResolvedValue({ data: { data: [{ id: 9 }] } });
    const { Wrapper } = makeWrapper();

    const { result } = renderHook(() => useCustomerOrdersQuery(), { wrapper: Wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(customerGet).toHaveBeenCalledWith("/customer/orders");
    expect(result.current.data).toEqual([{ id: 9 }]);
  });

  it("does not fetch when disabled", () => {
    const { Wrapper } = makeWrapper();

    const { result } = renderHook(() => useCustomerOrdersQuery(false), { wrapper: Wrapper });

    expect(result.current.fetchStatus).toBe("idle");
    expect(customerGet).not.toHaveBeenCalled();
  });
});
