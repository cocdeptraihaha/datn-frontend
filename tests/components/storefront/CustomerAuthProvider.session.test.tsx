import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { Mock } from "vitest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import customerApi, { clearCustomerToken, getCustomerToken, setCustomerToken } from "@/lib/customerApi";
import { CustomerAuthProvider, useCustomerAuth } from "@/components/storefront/CustomerAuthProvider";

vi.mock("@/lib/customerApi", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/customerApi")>();
  return {
    ...actual,
    default: { get: vi.fn(), post: vi.fn() },
  };
});

const getMock = customerApi.get as unknown as Mock;
const postMock = customerApi.post as unknown as Mock;

const account = { id: 1, name: "Khách A", email: "buyer@example.test" };
const tenantCustomer = { id: 11, name: "Khách A", email: "buyer@example.test" };

const meResponse = {
  data: { data: { account, customer: tenantCustomer } },
};

const renderAuth = () => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={client}>
      <CustomerAuthProvider>{children}</CustomerAuthProvider>
    </QueryClientProvider>
  );
  return { client, ...renderHook(() => useCustomerAuth(), { wrapper }) };
};

describe("CustomerAuthProvider session boundaries", () => {
  beforeEach(() => {
    getMock.mockReset();
    postMock.mockReset();
    sessionStorage.clear();
    localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    sessionStorage.clear();
    localStorage.clear();
  });

  it("loads the host-scoped customer session without touching the merchant session", async () => {
    localStorage.setItem("access_token", "merchant-token");
    localStorage.setItem("tenant_id", "shop-a");
    setCustomerToken("customer-a");
    getMock.mockResolvedValue(meResponse);

    const { result } = renderAuth();

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(getMock).toHaveBeenCalledWith("/customer/me");
    expect(result.current.account).toEqual(account);
    expect(result.current.customer).toEqual(tenantCustomer);
    expect(localStorage.getItem("access_token")).toBe("merchant-token");
    expect(localStorage.getItem("tenant_id")).toBe("shop-a");
  });

  it("stores the verified customer token and session without changing the merchant login", async () => {
    localStorage.setItem("access_token", "merchant-token");
    localStorage.setItem("tenant_id", "shop-a");
    getMock.mockResolvedValue(meResponse);
    postMock.mockResolvedValue({
      data: { token: "customer-b", account, customer: tenantCustomer },
    });

    const { client, result } = renderAuth();

    await act(async () => {
      await result.current.verifyOtp("buyer@example.test", "123456");
    });

    expect(postMock).toHaveBeenCalledWith("/customer/otp/verify", {
      email: "buyer@example.test",
      code: "123456",
    });
    expect(getCustomerToken()).toBe("customer-b");
    expect(result.current.account).toEqual(account);
    expect(client.getQueryData(["customer", "me", "customer-b"])).toEqual({
      data: { account, customer: tenantCustomer },
    });
    expect(localStorage.getItem("access_token")).toBe("merchant-token");
    expect(localStorage.getItem("tenant_id")).toBe("shop-a");
  });

  it("clears the customer token and cache on logout even when the API request fails", async () => {
    setCustomerToken("customer-a");
    getMock.mockResolvedValue(meResponse);
    postMock.mockRejectedValue(new Error("network"));
    localStorage.setItem("access_token", "merchant-token");
    localStorage.setItem("tenant_id", "shop-a");

    const { client, result } = renderAuth();
    await waitFor(() => expect(result.current.account).toEqual(account));
    client.setQueryData(["customer", "orders"], { data: [{ id: 1 }] });

    await act(async () => {
      await result.current.logout();
    });

    expect(postMock).toHaveBeenCalledWith("/customer/logout");
    expect(getCustomerToken()).toBeNull();
    expect(result.current.account).toBeNull();
    expect(client.getQueryData(["customer", "orders"])).toBeUndefined();
    expect(localStorage.getItem("access_token")).toBe("merchant-token");
    expect(localStorage.getItem("tenant_id")).toBe("shop-a");
  });

  it("hides the session and drops customer orders when /customer/me fails", async () => {
    setCustomerToken("customer-a");
    getMock.mockRejectedValue({ response: { status: 500 } });

    const { client, result } = renderAuth();
    client.setQueryData(["customer", "orders"], { data: [{ id: 1 }] });

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.account).toBeNull();
    expect(result.current.customer).toBeNull();
    await waitFor(() => expect(client.getQueryData(["customer", "orders"])).toBeUndefined());
  });

  it("follows the stored token across storage events and remounts", async () => {
    getMock.mockResolvedValue(meResponse);
    const { result, unmount } = renderAuth();
    expect(result.current.account).toBeNull();

    act(() => {
      setCustomerToken("customer-tab");
      window.dispatchEvent(new Event("storage"));
    });
    await waitFor(() => expect(result.current.account).toEqual(account));

    unmount();
    act(() => clearCustomerToken());
    setCustomerToken("customer-remount");

    const remounted = renderAuth();
    await waitFor(() => expect(remounted.result.current.account).toEqual(account));
    expect(getCustomerToken()).toBe("customer-remount");
  });

  it("drops the active session when refresh sees no stored token", async () => {
    setCustomerToken("customer-a");
    getMock.mockResolvedValue(meResponse);
    const { result } = renderAuth();
    await waitFor(() => expect(result.current.account).toEqual(account));

    act(() => clearCustomerToken());
    await act(async () => {
      await result.current.refresh();
    });

    expect(result.current.account).toBeNull();
    expect(result.current.customer).toBeNull();
  });
});
