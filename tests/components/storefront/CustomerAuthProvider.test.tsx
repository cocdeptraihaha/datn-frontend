import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cartSessionKey, queryKeys } from "@/lib/query-keys";
import {
  CustomerAuthProvider,
  useCustomerAuth,
} from "@/components/storefront/CustomerAuthProvider";

const state = vi.hoisted(() => ({ token: null as string | null }));
const apiMock = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));

vi.mock("@/lib/customerApi", () => ({
  CUSTOMER_SESSION_INVALIDATED_EVENT: "customer-session-invalidated",
  default: apiMock,
  getCustomerToken: () => state.token,
  setCustomerToken: (token: string) => {
    state.token = token;
  },
  clearCustomerToken: () => {
    state.token = null;
  },
}));

vi.mock("@/features/cart/queries", () => ({
  resetCartCache: (queryClient: {
    removeQueries: (filters: { queryKey: readonly unknown[] }) => void;
  }) => queryClient.removeQueries({ queryKey: ["cart"] }),
}));

const shopperCart = { data: { items: [{ id: 1, variant_id: 1, quantity: 1 }] } };

const renderProvider = ({ seedCart = false } = {}) => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  if (seedCart) {
    queryClient.setQueryData(queryKeys.cart, shopperCart);
    queryClient.setQueryData(cartSessionKey("buynow_old"), shopperCart);
  }
  const { result } = renderHook(() => useCustomerAuth(), {
    wrapper: ({ children }: { children: React.ReactNode }) => (
      <QueryClientProvider client={queryClient}>
        <CustomerAuthProvider>{children}</CustomerAuthProvider>
      </QueryClientProvider>
    ),
  });
  return { queryClient, result };
};

beforeEach(() => {
  state.token = "token-1";
  apiMock.get.mockReset();
  apiMock.post.mockReset();
  apiMock.get.mockResolvedValue({
    data: {
      data: {
        account: { id: 1, name: "Buyer", email: "buyer@example.test" },
        customer: { id: 9, name: "Buyer" },
      },
    },
  });
  apiMock.post.mockResolvedValue({ data: { data: {} } });
});

afterEach(cleanup);

describe("CustomerAuthProvider cart isolation", () => {
  it("drops shopper and buy-now cart caches on logout", async () => {
    const { queryClient, result } = renderProvider();
    await waitFor(() => expect(result.current.customer?.id).toBe(9));

    queryClient.setQueryData(queryKeys.cart, shopperCart);
    queryClient.setQueryData(cartSessionKey("buynow_1"), shopperCart);

    await act(async () => {
      await result.current.logout();
    });

    expect(state.token).toBeNull();
    expect(queryClient.getQueryData(queryKeys.cart)).toBeUndefined();
    expect(queryClient.getQueryData(cartSessionKey("buynow_1"))).toBeUndefined();
  });

  it("drops the previous cart cache after a new OTP session", async () => {
    state.token = null;
    apiMock.post.mockResolvedValueOnce({
      data: {
        token: "token-2",
        account: { id: 2, name: "Buyer 2", email: "buyer2@example.test" },
        customer: { id: 10, name: "Buyer 2" },
      },
    });

    const { queryClient, result } = renderProvider();
    await waitFor(() => expect(result.current.loading).toBe(false));

    queryClient.setQueryData(queryKeys.cart, shopperCart);

    await act(async () => {
      await result.current.verifyOtp("buyer2@example.test", "123456");
    });

    expect(state.token).toBe("token-2");
    expect(queryClient.getQueryData(queryKeys.cart)).toBeUndefined();
  });

  it("drops the cart cache when the stored session is rejected", async () => {
    apiMock.get.mockRejectedValue({ response: { status: 401 } });

    const { queryClient } = renderProvider({ seedCart: true });

    await waitFor(() => expect(queryClient.getQueryData(queryKeys.cart)).toBeUndefined());
    expect(queryClient.getQueryData(cartSessionKey("buynow_old"))).toBeUndefined();
  });
});
