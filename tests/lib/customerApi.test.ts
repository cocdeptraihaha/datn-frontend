import { AxiosError, type AxiosAdapter } from "axios";
import { afterEach, describe, expect, it, vi } from "vitest";
import customerApi, {
  clearCustomerToken,
  getCustomerToken,
  setCustomerToken,
} from "@/lib/customerApi";
import { TENANT_ID_KEY } from "@/lib/api";

const originalLocation = window.location;

const setHostname = (hostname: string) => {
  Object.defineProperty(window, "location", {
    configurable: true,
    value: { ...originalLocation, hostname, protocol: "http:" },
  });
};

afterEach(() => {
  sessionStorage.clear();
  localStorage.clear();
  Object.defineProperty(window, "location", {
    configurable: true,
    value: originalLocation,
  });
  vi.restoreAllMocks();
});

describe("customer token storage", () => {

  it("stores the token per storefront host in sessionStorage", () => {
    setCustomerToken("customer-token-1");

    expect(
      sessionStorage.getItem(`customer_token:${window.location.hostname}`),
    ).toBe("customer-token-1");
    expect(getCustomerToken()).toBe("customer-token-1");
  });

  it("clears the token without touching localStorage", () => {
    setCustomerToken("customer-token-2");
    clearCustomerToken();

    expect(getCustomerToken()).toBeNull();
    expect(
      localStorage.getItem(`customer_token:${window.location.hostname}`),
    ).toBeNull();
  });

  it("isolates tokens between storefront hosts", () => {
    setHostname("shop-a.localhost");
    setCustomerToken("token-a");

    setHostname("shop-b.localhost");
    expect(getCustomerToken()).toBeNull();
    setCustomerToken("token-b");

    setHostname("shop-a.localhost");
    expect(getCustomerToken()).toBe("token-a");
    setHostname("shop-b.localhost");
    expect(getCustomerToken()).toBe("token-b");
  });
});

describe("customer API session boundaries", () => {
  const captureAdapter = () => {
    const captured: { headers?: Record<string, unknown> } = {};
    const adapter: AxiosAdapter = async (config) => {
      captured.headers = config.headers as unknown as Record<string, unknown>;
      return { status: 200, statusText: "OK", data: { data: {} }, headers: {}, config };
    };
    return { adapter, captured };
  };

  const errorAdapter = (status: number | null) => {
    const adapter: AxiosAdapter = async (config) => {
      const response =
        status === null
          ? undefined
          : { status, statusText: "Error", data: {}, headers: {}, config };
      throw new AxiosError(
        status === null ? "Network Error" : "Request failed",
        status === null ? AxiosError.ERR_NETWORK : AxiosError.ERR_BAD_REQUEST,
        config,
        undefined,
        response,
      );
    };
    return adapter;
  };

  it("sends only the host-scoped customer token and tenant host", async () => {
    setHostname("shop-a.localhost");
    setCustomerToken("customer-a");
    localStorage.setItem("access_token", "merchant-token");
    localStorage.setItem(TENANT_ID_KEY, "shop-a");
    const { adapter, captured } = captureAdapter();

    await customerApi.get("/customer/me", { adapter });

    expect(captured.headers?.Authorization).toBe("Bearer customer-a");
    expect(captured.headers?.["X-Tenant-Host"]).toBe("shop-a.localhost");
    expect(captured.headers?.["X-Tenant-Id"]).toBeUndefined();
  });

  it("clears only the customer token on 401 and leaves the merchant session alone", async () => {
    const replace = vi.fn();
    setHostname("shop-a.localhost");
    Object.defineProperty(window, "location", {
      configurable: true,
      value: { ...originalLocation, hostname: "shop-a.localhost", protocol: "http:", replace },
    });
    setCustomerToken("customer-a");
    localStorage.setItem("access_token", "merchant-token");
    localStorage.setItem(TENANT_ID_KEY, "shop-a");

    await expect(
      customerApi.get("/customer/me", { adapter: errorAdapter(401) }),
    ).rejects.toMatchObject({ response: { status: 401 } });

    expect(getCustomerToken()).toBeNull();
    expect(localStorage.getItem("access_token")).toBe("merchant-token");
    expect(localStorage.getItem(TENANT_ID_KEY)).toBe("shop-a");
    expect(replace).not.toHaveBeenCalled();
  });

  it("keeps the customer token when the failure is not 401", async () => {
    setHostname("shop-a.localhost");
    setCustomerToken("customer-a");

    await expect(
      customerApi.get("/customer/me", { adapter: errorAdapter(500) }),
    ).rejects.toMatchObject({ response: { status: 500 } });

    expect(getCustomerToken()).toBe("customer-a");
  });

  it("does not retry customer writes on network failure", async () => {
    setHostname("shop-a.localhost");
    setCustomerToken("customer-a");
    const adapter = vi.fn<AxiosAdapter>(async (config) => {
      throw new AxiosError("Network Error", AxiosError.ERR_NETWORK, config);
    });

    await expect(
      customerApi.post("/customer/otp/request", { email: "buyer@example.test" }, { adapter }),
    ).rejects.toMatchObject({ code: AxiosError.ERR_NETWORK });
    expect(adapter).toHaveBeenCalledTimes(1);
  });
});
