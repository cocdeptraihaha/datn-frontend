import { AxiosError, type AxiosAdapter } from "axios";
import { afterEach, describe, expect, it, vi } from "vitest";
import customerApi, {
  CUSTOMER_SESSION_INVALIDATED_EVENT,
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

  it("notifies storefront listeners when the current customer session gets 401", async () => {
    setHostname("shop-a.localhost");
    setCustomerToken("customer-a");
    const invalidated = vi.fn();
    window.addEventListener(CUSTOMER_SESSION_INVALIDATED_EVENT, invalidated);

    try {
      await expect(
        customerApi.get("/customer/orders", { adapter: errorAdapter(401) }),
      ).rejects.toMatchObject({ response: { status: 401 } });

      expect(getCustomerToken()).toBeNull();
      expect(invalidated).toHaveBeenCalledTimes(1);
    } finally {
      window.removeEventListener(CUSTOMER_SESSION_INVALIDATED_EVENT, invalidated);
    }
  });

  it("does not clear a newer customer session when an older request gets 401", async () => {
    setHostname("shop-a.localhost");
    setCustomerToken("older-token");
    let release: (() => void) | undefined;
    const adapter: AxiosAdapter = (config) =>
      new Promise((_, reject) => {
        release = () =>
          reject(
            new AxiosError(
              "Request failed",
              AxiosError.ERR_BAD_REQUEST,
              config,
              undefined,
              { status: 401, statusText: "Unauthorized", data: {}, headers: {}, config },
            ),
          );
      });
    const invalidated = vi.fn();
    window.addEventListener(CUSTOMER_SESSION_INVALIDATED_EVENT, invalidated);

    try {
      const pending = customerApi.get("/customer/orders", { adapter });
      await new Promise((resolve) => setTimeout(resolve, 0));
      setCustomerToken("newer-token");
      release?.();

      await expect(pending).rejects.toMatchObject({ response: { status: 401 } });
      expect(getCustomerToken()).toBe("newer-token");
      expect(invalidated).not.toHaveBeenCalled();
    } finally {
      window.removeEventListener(CUSTOMER_SESSION_INVALIDATED_EVENT, invalidated);
    }
  });

  it("does not treat a guest 401 as the current customer session", async () => {
    setHostname("shop-a.localhost");
    let release: (() => void) | undefined;
    const adapter: AxiosAdapter = (config) =>
      new Promise((_, reject) => {
        release = () =>
          reject(
            new AxiosError(
              "Request failed",
              AxiosError.ERR_BAD_REQUEST,
              config,
              undefined,
              { status: 401, statusText: "Unauthorized", data: {}, headers: {}, config },
            ),
          );
      });
    const invalidated = vi.fn();
    window.addEventListener(CUSTOMER_SESSION_INVALIDATED_EVENT, invalidated);

    try {
      const pending = customerApi.get("/customer/orders", { adapter });
      await new Promise((resolve) => setTimeout(resolve, 0));
      setCustomerToken("newer-token");
      release?.();

      await expect(pending).rejects.toMatchObject({ response: { status: 401 } });
      expect(getCustomerToken()).toBe("newer-token");
      expect(invalidated).not.toHaveBeenCalled();
    } finally {
      window.removeEventListener(CUSTOMER_SESSION_INVALIDATED_EVENT, invalidated);
    }
  });

  it("keeps the customer session and stays quiet on network failures", async () => {
    setHostname("shop-a.localhost");
    setCustomerToken("customer-a");
    const invalidated = vi.fn();
    window.addEventListener(CUSTOMER_SESSION_INVALIDATED_EVENT, invalidated);

    try {
      await expect(
        customerApi.post("/customer/orders/1/reviews", {}, { adapter: errorAdapter(null) }),
      ).rejects.toMatchObject({ code: AxiosError.ERR_NETWORK });

      expect(getCustomerToken()).toBe("customer-a");
      expect(invalidated).not.toHaveBeenCalled();
    } finally {
      window.removeEventListener(CUSTOMER_SESSION_INVALIDATED_EVENT, invalidated);
    }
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
