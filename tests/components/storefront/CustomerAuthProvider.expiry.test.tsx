import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AxiosError, type AxiosAdapter, type AxiosResponse, type InternalAxiosRequestConfig } from "axios";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import customerApi, {
  clearCustomerToken,
  getCustomerToken,
  setCustomerToken,
} from "@/lib/customerApi";
import {
  CustomerAuthProvider,
  useCustomerAuth,
} from "@/components/storefront/CustomerAuthProvider";
import { cartSessionKey, queryKeys } from "@/lib/query-keys";

const originalAdapter = customerApi.defaults.adapter;

const account = { id: 1, name: "Khách A", email: "buyer@example.test" };
const tenantCustomer = { id: 11, name: "Khách A", email: "buyer@example.test" };
const shopperCart = { data: { items: [{ id: 1, variant_id: 1, quantity: 1 }] } };

const ok = (
  config: InternalAxiosRequestConfig,
  data: unknown,
): AxiosResponse => ({
  status: 200,
  statusText: "OK",
  data,
  headers: {},
  config,
});

const unauthorized = (config: InternalAxiosRequestConfig): never => {
  throw new AxiosError(
    "Request failed",
    AxiosError.ERR_BAD_REQUEST,
    config,
    undefined,
    { status: 401, statusText: "Unauthorized", data: {}, headers: {}, config },
  );
};

const serverError = (config: InternalAxiosRequestConfig): never => {
  throw new AxiosError(
    "Request failed",
    AxiosError.ERR_BAD_RESPONSE,
    config,
    undefined,
    { status: 503, statusText: "Service Unavailable", data: {}, headers: {}, config },
  );
};

const installAdapter = (
  handler: (config: InternalAxiosRequestConfig) => Promise<AxiosResponse> | AxiosResponse,
) => {
  customerApi.defaults.adapter = ((config: InternalAxiosRequestConfig) =>
    Promise.resolve(handler(config))) as AxiosAdapter;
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

const seedPrivateCaches = (client: QueryClient) => {
  client.setQueryData(queryKeys.customerOrders, { data: [{ id: 1 }] });
  client.setQueryData(queryKeys.cart, shopperCart);
  client.setQueryData(cartSessionKey("buynow_1"), shopperCart);
};

const expectPrivateCachesDropped = (client: QueryClient) => {
  expect(client.getQueryData(queryKeys.customerOrders)).toBeUndefined();
  expect(client.getQueryData(queryKeys.cart)).toBeUndefined();
  expect(client.getQueryData(cartSessionKey("buynow_1"))).toBeUndefined();
};

describe("CustomerAuthProvider session expiration", () => {
  beforeEach(() => {
    clearCustomerToken();
    sessionStorage.clear();
    localStorage.clear();
    customerApi.defaults.adapter = originalAdapter;
  });

  afterEach(() => {
    cleanup();
    customerApi.defaults.adapter = originalAdapter;
    clearCustomerToken();
    sessionStorage.clear();
    localStorage.clear();
  });

  it("expires a verified session at the server expires_at and drops private caches", async () => {
    const expiresAt = new Date(Date.now() + 600).toISOString();
    const requests: Array<{ method?: string; url?: string }> = [];
    installAdapter((config) => {
      requests.push({ method: config.method, url: config.url });
      if (config.url === "/customer/otp/verify") {
        return ok(config, {
          token: "otp-token",
          expires_at: expiresAt,
          account,
          customer: tenantCustomer,
        });
      }
      if (config.url === "/customer/me") {
        return ok(config, {
          data: { account, customer: tenantCustomer },
          meta: { expires_at: expiresAt },
        });
      }
      return ok(config, { data: {} });
    });
    const beforeLocation = window.location.href;
    const { client, result } = renderAuth();

    await act(async () => {
      await result.current.verifyOtp("buyer@example.test", "123456");
    });

    expect(result.current.account).toEqual(account);
    expect(result.current.customer).toEqual(tenantCustomer);
    expect(getCustomerToken()).toBe("otp-token");
    seedPrivateCaches(client);

    await waitFor(() => expect(result.current.account).toBeNull(), { timeout: 3000 });

    expect(result.current.customer).toBeNull();
    expect(getCustomerToken()).toBeNull();
    expectPrivateCachesDropped(client);
    expect(requests.some((request) => request.url === "/customer/logout")).toBe(false);
    expect(window.location.href).toBe(beforeLocation);
  });

  it("refreshes /customer/me for an existing token and enforces meta.expires_at", async () => {
    const expiresAt = new Date(Date.now() + 600).toISOString();
    const requests: Array<{ url?: string; authorization?: unknown }> = [];
    installAdapter((config) => {
      requests.push({
        url: config.url,
        authorization: config.headers?.Authorization,
      });
      if (config.url === "/customer/me") {
        return ok(config, {
          data: { account, customer: tenantCustomer },
          meta: { expires_at: expiresAt },
        });
      }
      return ok(config, { data: {} });
    });
    setCustomerToken("existing-token");
    const { client, result } = renderAuth();

    await waitFor(() => expect(result.current.account).toEqual(account));
    expect(requests).toContainEqual({
      url: "/customer/me",
      authorization: "Bearer existing-token",
    });
    seedPrivateCaches(client);

    await waitFor(() => expect(result.current.account).toBeNull(), { timeout: 3000 });

    expect(getCustomerToken()).toBeNull();
    expectPrivateCachesDropped(client);
  });

  it("clears the UI and private caches when a non-me request gets a valid current 401", async () => {
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    const requests: Array<{ method?: string; url?: string }> = [];
    installAdapter((config) => {
      requests.push({ method: config.method, url: config.url });
      if (config.url === "/customer/me") {
        return ok(config, {
          data: { account, customer: tenantCustomer },
          meta: { expires_at: expiresAt },
        });
      }
      if (config.url === "/customer/orders") {
        return unauthorized(config);
      }
      return ok(config, { data: {} });
    });
    setCustomerToken("current-token");
    const { client, result } = renderAuth();

    await waitFor(() => expect(result.current.account).toEqual(account));
    seedPrivateCaches(client);

    await act(async () => {
      await customerApi.get("/customer/orders").catch(() => undefined);
    });

    expect(getCustomerToken()).toBeNull();
    await waitFor(() => expect(result.current.account).toBeNull());
    expect(result.current.customer).toBeNull();
    expectPrivateCachesDropped(client);
    expect(requests.some((request) => request.url === "/customer/logout")).toBe(false);
  });

  it("keeps the customer token when /customer/me fails with 5xx", async () => {
    installAdapter((config) => {
      if (config.url === "/customer/me") {
        return serverError(config);
      }
      return ok(config, { data: {} });
    });
    setCustomerToken("existing-token");
    const { result } = renderAuth();

    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(getCustomerToken()).toBe("existing-token");
    expect(result.current.account).toBeNull();
  });
});
