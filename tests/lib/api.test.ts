import axios, { AxiosError, CanceledError, type AxiosAdapter } from "axios";
import { afterEach, describe, expect, it, vi } from "vitest";
import api, {
  TENANT_ID_KEY,
  getApiBaseUrl,
  getPlatformHost,
  isPlatformHost,
  isTenantHost,
} from "@/lib/api";
import {
  clearStorefrontSuspension,
  getStorefrontSuspensionNotice,
} from "@/lib/storefront-suspension";
import { superadminEndpoint } from "@/lib/superadmin/contract";

vi.hoisted(() => {
  process.env.NEXT_PUBLIC_ROOT_DOMAIN = "localhost";
  process.env.NEXT_PUBLIC_PLATFORM_DOMAIN = "platform.localhost";
  delete process.env.NEXT_PUBLIC_API_BASE_URL;
});

const originalLocation = window.location;

const setHostname = (hostname: string) => {
  Object.defineProperty(window, "location", {
    configurable: true,
    value: { ...originalLocation, hostname, protocol: "http:" },
  });
};

describe("host helpers", () => {
  afterEach(() => {
    Object.defineProperty(window, "location", {
      configurable: true,
      value: originalLocation,
    });
  });

  it("uses the default platform host", () => {
    expect(getPlatformHost()).toBe("platform.localhost");
  });

  it("detects tenant storefront hosts only", () => {
    setHostname("shop.localhost");
    expect(isTenantHost()).toBe(true);

    setHostname("localhost");
    expect(isTenantHost()).toBe(false);

    setHostname("platform.localhost");
    expect(isTenantHost()).toBe(false);

    setHostname("127.0.0.1");
    expect(isTenantHost()).toBe(false);
  });

  it("detects the platform host", () => {
    setHostname("platform.localhost");
    expect(isPlatformHost()).toBe(true);

    setHostname("shop.localhost");
    expect(isPlatformHost()).toBe(false);
  });

  it("falls back to the local backend when NEXT_PUBLIC_API_BASE_URL is unset", () => {
    expect(getApiBaseUrl()).toBe("http://localhost:8000/api");
  });

  it("keeps the env-driven API base on every host", () => {
    setHostname("shop.localhost");
    expect(getApiBaseUrl()).toBe("http://localhost:8000/api");
  });
});

describe("getApiBaseUrl host routing", () => {
  afterEach(() => {
    Object.defineProperty(window, "location", {
      configurable: true,
      value: originalLocation,
    });
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("targets the platform host from the platform browser host", () => {
    setHostname("platform.localhost");
    expect(getApiBaseUrl()).toBe("http://platform.localhost:8000/api");
  });

  it("keeps the configured base on root and storefront hosts", () => {
    setHostname("localhost");
    expect(getApiBaseUrl()).toBe("http://localhost:8000/api");

    setHostname("shop.localhost");
    expect(getApiBaseUrl()).toBe("http://localhost:8000/api");
  });

  it("keeps an explicitly configured external API base", async () => {
    vi.resetModules();
    vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "https://api.example.com/v1");
    const { getApiBaseUrl: getFreshApiBaseUrl } = await import("@/lib/api");
    setHostname("platform.localhost");
    expect(getFreshApiBaseUrl()).toBe("https://api.example.com/v1");
  });

  it("rewrites a 127.0.0.1 base with a nondefault port and path", async () => {
    vi.resetModules();
    vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "http://127.0.0.1:9000/api/v2");
    const { getApiBaseUrl: getFreshApiBaseUrl } = await import("@/lib/api");
    setHostname("platform.localhost");
    expect(getFreshApiBaseUrl()).toBe("http://platform.localhost:9000/api/v2");
  });
});

describe("domain-based configuration", () => {
  afterEach(() => {
    Object.defineProperty(window, "location", {
      configurable: true,
      value: originalLocation,
    });
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("uses the configured HTTPS API base and real domain hosts without rewriting", async () => {
    vi.resetModules();
    vi.stubEnv("NEXT_PUBLIC_ROOT_DOMAIN", "tenantify.id.vn");
    vi.stubEnv("NEXT_PUBLIC_PLATFORM_DOMAIN", "platform.tenantify.id.vn");
    vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "https://api.tenantify.id.vn/api");
    const fresh = await import("@/lib/api");

    expect(fresh.getRootDomain()).toBe("tenantify.id.vn");
    expect(fresh.getPlatformHost()).toBe("platform.tenantify.id.vn");

    setHostname("platform.tenantify.id.vn");
    expect(fresh.isPlatformHost()).toBe(true);
    expect(fresh.getApiBaseUrl()).toBe("https://api.tenantify.id.vn/api");

    setHostname("shop-a.tenantify.id.vn");
    expect(fresh.isTenantHost()).toBe(true);
    expect(fresh.isPlatformHost()).toBe(false);
    expect(fresh.getApiBaseUrl()).toBe("https://api.tenantify.id.vn/api");

    setHostname("tenantify.id.vn");
    expect(fresh.isTenantHost()).toBe(false);
    expect(fresh.getApiBaseUrl()).toBe("https://api.tenantify.id.vn/api");
  });
});

describe("API request errors", () => {
  afterEach(() => vi.restoreAllMocks());

  it.each([["api", api], ["axios", axios]] as const)("does not log or retry cancellation in %s", async (_name, client) => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const canceled = new CanceledError("canceled");
    const adapter = vi.fn<AxiosAdapter>(async (config) => {
      canceled.config = config;
      throw canceled;
    });

    await expect(client.get("/admin/order-notifications/2", { adapter })).rejects.toBe(canceled);
    expect(adapter).toHaveBeenCalledTimes(1);
    expect(log).not.toHaveBeenCalled();
  });

  it("redacts recipient endpoint error contents", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const adapter: AxiosAdapter = async (config) => {
      const response = { status: 500, statusText: "Internal Server Error",
        data: { bank_account_number: "0000000000012345" }, headers: {}, config };
      throw new AxiosError("Sensitive response", AxiosError.ERR_BAD_RESPONSE, config, undefined, response);
    };

    await expect(api.get("/admin/refunds/99/recipient", { adapter })).rejects.toMatchObject({ response: { status: 500 } });
    expect(log).toHaveBeenCalledWith("[api]", "GET", expect.stringContaining("/admin/refunds/99/recipient"), 500, "REDACTED");
  });

  it.each([
    ["put", "/superadmin/settings"],
    ["post", "/superadmin/settings/history/42/restore"],
  ])("redacts authenticated setting changes from error logs: %s %s", async (method, url) => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const adapter: AxiosAdapter = async (config) => {
      const response = { status: 500, statusText: "Internal Server Error", data: { echoed: "private-fixture" }, headers: {}, config };
      throw new AxiosError("Private failure", AxiosError.ERR_BAD_RESPONSE, config, undefined, response);
    };
    await expect(api.request({ method, url, adapter })).rejects.toMatchObject({ response: { status: 500 } });
    expect(log).toHaveBeenCalledWith("[api]", method.toUpperCase(), expect.stringContaining(url), 500, "REDACTED");
  });

  it("still logs a server error", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const adapter = vi.fn<AxiosAdapter>(async (config) => {
      const response = { status: 500, statusText: "Internal Server Error", data: {}, headers: {}, config };
      throw new AxiosError("Server error", AxiosError.ERR_BAD_RESPONSE, config, undefined, response);
    });

    await expect(api.get("/admin/order-notifications/2", { adapter })).rejects.toMatchObject({ response: { status: 500 } });
    expect(adapter).toHaveBeenCalledTimes(1);
    expect(log).toHaveBeenCalledWith("[api]", "GET", expect.stringContaining("/admin/order-notifications/2"), 500, {});
  });
});

describe("expired admin session", () => {
  function mockLocation(hostname: string, pathname: string) {
    const replace = vi.fn();
    Object.defineProperty(window, "location", {
      configurable: true,
      value: { ...originalLocation, hostname, pathname, replace },
    });
    localStorage.setItem("access_token", "fixture-only");
    localStorage.setItem(TENANT_ID_KEY, "fixture-shop");
    return replace;
  }

  const unauthorized: AxiosAdapter = async (config) => {
    const response = { status: 401, statusText: "Unauthorized", data: {}, headers: {}, config };
    throw new AxiosError("Unauthorized", AxiosError.ERR_BAD_REQUEST, config, undefined, response);
  };

  afterEach(() => {
    Object.defineProperty(window, "location", { configurable: true, value: originalLocation });
    localStorage.removeItem("access_token");
    localStorage.removeItem(TENANT_ID_KEY);
    vi.restoreAllMocks();
  });

  it.each([
    ["platform.localhost", "/superadmin", "/auth/me"],
    ["platform.localhost", "/superadmin/tenants/shop", "/superadmin/tenants/shop"],
    ["localhost", "/admin/orders", "/auth/me"],
  ])("redirects an expired session on %s%s without logging an overlay error", async (hostname, pathname, request) => {
    const replace = mockLocation(hostname, pathname);
    const log = vi.spyOn(console, "error").mockImplementation(() => {});

    await expect(api.get(request, { adapter: unauthorized })).rejects.toMatchObject({ response: { status: 401 } });
    expect(replace).toHaveBeenCalledExactlyOnceWith("/auth/login");
    expect(localStorage.getItem("access_token")).toBeNull();
    expect(localStorage.getItem(TENANT_ID_KEY)).toBeNull();
    expect(log).not.toHaveBeenCalled();
  });

  it.each([
    ["/auth/login", "/auth/me"],
    ["/superadmin", "/auth/logout"],
    ["/superadmin-example", "/auth/me"],
  ])("leaves the session alone on %s for %s", async (pathname, request) => {
    const replace = mockLocation("platform.localhost", pathname);
    vi.spyOn(console, "error").mockImplementation(() => {});

    await expect(api.get(request, { adapter: unauthorized })).rejects.toMatchObject({ response: { status: 401 } });
    expect(replace).not.toHaveBeenCalled();
    expect(localStorage.getItem("access_token")).toBe("fixture-only");
  });

  it("ignores a late 401 from a request made with an old token", async () => {
    const replace = mockLocation("localhost", "/admin/orders");
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const staleResponse: AxiosAdapter = async (config) => {
      localStorage.setItem("access_token", "newer-token");
      const response = { status: 401, statusText: "Unauthorized", data: {}, headers: {}, config };
      throw new AxiosError("Unauthorized", AxiosError.ERR_BAD_REQUEST, config, undefined, response);
    };

    await expect(api.get("/auth/me", { adapter: staleResponse })).rejects.toMatchObject({
      response: { status: 401 },
    });
    expect(replace).not.toHaveBeenCalled();
    expect(localStorage.getItem("access_token")).toBe("newer-token");
    expect(localStorage.getItem(TENANT_ID_KEY)).toBe("fixture-shop");
    expect(log).not.toHaveBeenCalled();
  });

  it("ignores an unauthenticated 401 on a protected route", async () => {
    const replace = mockLocation("localhost", "/admin/orders");
    localStorage.removeItem("access_token");
    localStorage.setItem(TENANT_ID_KEY, "fixture-shop");
    const log = vi.spyOn(console, "error").mockImplementation(() => {});

    await expect(api.get("/auth/me", { adapter: unauthorized })).rejects.toMatchObject({
      response: { status: 401 },
    });
    expect(replace).not.toHaveBeenCalled();
    expect(localStorage.getItem(TENANT_ID_KEY)).toBe("fixture-shop");
    expect(log).not.toHaveBeenCalled();
  });

  it.each([
    ["403", 403],
    ["500", 500],
  ])("keeps an authenticated session on %s responses", async (_label, status) => {
    const replace = mockLocation("localhost", "/admin/orders");
    vi.spyOn(console, "error").mockImplementation(() => {});
    const failure: AxiosAdapter = async (config) => {
      const response = { status, statusText: "Error", data: {}, headers: {}, config };
      throw new AxiosError("Request failed", AxiosError.ERR_BAD_RESPONSE, config, undefined, response);
    };

    await expect(api.get("/auth/me", { adapter: failure })).rejects.toMatchObject({
      response: { status },
    });
    expect(replace).not.toHaveBeenCalled();
    expect(localStorage.getItem("access_token")).toBe("fixture-only");
    expect(localStorage.getItem(TENANT_ID_KEY)).toBe("fixture-shop");
  });

  it("keeps an authenticated session on network failures", async () => {
    const replace = mockLocation("localhost", "/admin/orders");
    vi.spyOn(console, "error").mockImplementation(() => {});
    const networkFailure: AxiosAdapter = async (config) => {
      throw new AxiosError("Network Error", AxiosError.ERR_NETWORK, config);
    };

    await expect(api.get("/auth/me", { adapter: networkFailure })).rejects.toMatchObject({
      code: AxiosError.ERR_NETWORK,
    });
    expect(replace).not.toHaveBeenCalled();
    expect(localStorage.getItem("access_token")).toBe("fixture-only");
    expect(localStorage.getItem(TENANT_ID_KEY)).toBe("fixture-shop");
  });

  it("redirects protected superadmin requests to login on 401", async () => {
    const replace = mockLocation("platform.localhost", "/superadmin");
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const paths = ["/auth/me", "/superadmin/access-context", "/superadmin/dashboard"];

    const results = await Promise.allSettled(
      paths.map((path) => api.get(path, { adapter: unauthorized })),
    );

    expect(results.every((result) => result.status === "rejected")).toBe(true);
    expect(replace).toHaveBeenCalledTimes(1);
    expect(replace).toHaveBeenCalledWith("/auth/login");
    expect(log).not.toHaveBeenCalled();
  });

  it("redirects only once when concurrent authenticated requests return 401", async () => {
    const replace = mockLocation("localhost", "/admin/orders");
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    let started = 0;
    let releaseBoth!: () => void;
    const bothStarted = new Promise<void>((resolve) => {
      releaseBoth = resolve;
    });
    const concurrentAdapter: AxiosAdapter = async (config) => {
      started += 1;
      if (started === 2) releaseBoth();
      await bothStarted;
      const response = { status: 401, statusText: "Unauthorized", data: {}, headers: {}, config };
      throw new AxiosError("Unauthorized", AxiosError.ERR_BAD_REQUEST, config, undefined, response);
    };

    const results = await Promise.allSettled([
      api.get("/admin/orders", { adapter: concurrentAdapter }),
      api.get("/admin/orders", { adapter: concurrentAdapter }),
    ]);

    expect(results.every((result) => result.status === "rejected")).toBe(true);
    expect(replace).toHaveBeenCalledExactlyOnceWith("/auth/login");
    expect(localStorage.getItem("access_token")).toBeNull();
    expect(localStorage.getItem(TENANT_ID_KEY)).toBeNull();
    expect(log).not.toHaveBeenCalled();
  });
});

describe("merchant admin tenant pinning", () => {
  afterEach(() => {
    localStorage.removeItem("access_token");
    localStorage.removeItem(TENANT_ID_KEY);
  });

  const captureAdapter = async (captured: { headers?: Record<string, unknown> }): Promise<AxiosAdapter> =>
    async (config) => {
      captured.headers = config.headers as unknown as Record<string, unknown>;
      return { status: 200, statusText: "OK", data: { data: {} }, headers: {}, config };
    };

  it("pins the remembered tenant on merchant admin requests without any cross-origin support header", async () => {
    localStorage.setItem(TENANT_ID_KEY, "shop-a");
    localStorage.setItem("access_token", "merchant-token");
    window.history.replaceState({}, "", "/admin?support_session=42&support_tenant=shop-a");
    const captured: { headers?: Record<string, unknown> } = {};

    await api.get("/admin/access-context", { adapter: await captureAdapter(captured) });

    expect(captured.headers?.["X-Tenant-Id"]).toBe("shop-a");
    expect(captured.headers?.["X-Support-Session"]).toBeUndefined();
  });

  it("does not attach tenant pinning outside merchant admin routes", async () => {
    localStorage.setItem(TENANT_ID_KEY, "shop-a");
    const captured: { headers?: Record<string, unknown> } = {};

    await api.get("/auth/me", { adapter: await captureAdapter(captured) });

    expect(captured.headers?.["X-Tenant-Id"]).toBeUndefined();
  });
});

describe("storefront suspension 423 handling", () => {
  afterEach(() => {
    clearStorefrontSuspension();
    vi.restoreAllMocks();
  });

  it("publishes a suspension notice when a storefront write returns 423", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const suspendedAdapter: AxiosAdapter = async (config) => {
      const response = {
        status: 423,
        statusText: "Locked",
        data: {
          message: "Cửa hàng đang tạm dừng nhận đơn. Bảo trì.",
          code: "tenant_suspended",
          reason: "Bảo trì",
          support_email: "support@example.test",
        },
        headers: {},
        config,
      };
      throw new AxiosError("Locked", AxiosError.ERR_BAD_REQUEST, config, undefined, response);
    };

    await expect(api.post("/cart/items", {}, { adapter: suspendedAdapter })).rejects.toMatchObject({
      response: { status: 423 },
    });
    expect(getStorefrontSuspensionNotice()).toMatchObject({
      code: "tenant_suspended",
      reason: "Bảo trì",
      support_email: "support@example.test",
    });
  });

  it("recognizes only the storefront sales entitlement error, not administrative subscription errors", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const closedAdapter: AxiosAdapter = async (config) => {
      throw new AxiosError("Payment Required", AxiosError.ERR_BAD_REQUEST, config, undefined, {
        status: 402, statusText: "Payment Required",
        data: { code: "subscription_required", message: "Cửa hàng tạm ngừng nhận đơn mới." },
        headers: {}, config,
      });
    };
    await expect(api.post("/auth/create-store", {}, { adapter: closedAdapter })).rejects.toMatchObject({response:{status:402}});
    expect(getStorefrontSuspensionNotice()).toBeNull();
    await expect(api.post("/cart/items", {}, { adapter: closedAdapter })).rejects.toMatchObject({response:{status:402}});
    expect(getStorefrontSuspensionNotice()).toMatchObject({ code: "subscription_required" });
  });
});

describe("request session boundaries", () => {
  const captureAdapter = () => {
    const captured: { headers?: Record<string, unknown> } = {};
    const adapter: AxiosAdapter = async (config) => {
      captured.headers = config.headers as unknown as Record<string, unknown>;
      return { status: 200, statusText: "OK", data: { data: {} }, headers: {}, config };
    };
    return { adapter, captured };
  };

  afterEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    Object.defineProperty(window, "location", {
      configurable: true,
      value: originalLocation,
    });
  });

  it("attaches merchant credentials and tenant pinning outside guest checkout", async () => {
    setHostname("localhost");
    localStorage.setItem("access_token", "merchant-token");
    localStorage.setItem(TENANT_ID_KEY, "shop-a");
    localStorage.setItem("cart_session_id", "cart-fixed");
    const adminRequest = captureAdapter();

    await api.get("/admin/orders", { adapter: adminRequest.adapter });

    expect(adminRequest.captured.headers?.Authorization).toBe("Bearer merchant-token");
    expect(adminRequest.captured.headers?.["X-Tenant-Id"]).toBe("shop-a");
    expect(adminRequest.captured.headers?.["X-Tenant-Host"]).toBe("localhost");
    expect(adminRequest.captured.headers?.["X-Cart-Session"]).toBe("cart-fixed");

    const checkoutRequest = captureAdapter();
    await api.post("/checkout", {}, { adapter: checkoutRequest.adapter });

    expect(checkoutRequest.captured.headers?.Authorization).toBeUndefined();
    expect(checkoutRequest.captured.headers?.["X-Tenant-Id"]).toBeUndefined();
  });

  it("never forwards a customer session token through the merchant client", async () => {
    setHostname("shop-a.localhost");
    sessionStorage.setItem("customer_token:shop-a.localhost", "customer-token");
    const capture = captureAdapter();

    await api.get("/tenant-info", { adapter: capture.adapter });

    expect(capture.captured.headers?.Authorization).toBeUndefined();

    localStorage.setItem("access_token", "merchant-token");
    const merchantCapture = captureAdapter();
    await api.get("/auth/me", { adapter: merchantCapture.adapter });

    expect(merchantCapture.captured.headers?.Authorization).toBe("Bearer merchant-token");
  });
});

describe("write and conflict error handling", () => {
  afterEach(() => vi.restoreAllMocks());

  it("does not retry network failures for write requests", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const adapter = vi.fn<AxiosAdapter>(async (config) => {
      throw new AxiosError("Network Error", AxiosError.ERR_NETWORK, config);
    });

    await expect(
      api.post("/admin/products", { name: "Fixture" }, { adapter }),
    ).rejects.toMatchObject({ code: AxiosError.ERR_NETWORK });
    expect(adapter).toHaveBeenCalledTimes(1);
    expect(log).toHaveBeenCalled();
  });

  it.each([409, 422])("passes %i responses through without redirect or retry", async (status) => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const adapter = vi.fn<AxiosAdapter>(async (config) => {
      const response = { status, statusText: "Error", data: { message: "Fixture" }, headers: {}, config };
      throw new AxiosError("Request failed", AxiosError.ERR_BAD_REQUEST, config, undefined, response);
    });

    await expect(
      api.patch("/admin/products/1", { name: "Fixture" }, { adapter }),
    ).rejects.toMatchObject({ response: { status } });
    expect(adapter).toHaveBeenCalledTimes(1);
    expect(log).toHaveBeenCalled();
  });

  it("does not log a handled checkout quote 422 but still rejects it", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const adapter = vi.fn<AxiosAdapter>(async (config) => {
      const response = {
        status: 422,
        statusText: "Unprocessable Entity",
        data: { message: 'Mã giảm giá "ZZQ" không tồn tại.', code: "discount_unknown" },
        headers: {},
        config,
      };
      throw new AxiosError("Request failed", AxiosError.ERR_BAD_REQUEST, config, undefined, response);
    });

    await expect(
      api.post("/checkout/quote", { session_id: "session-1", coupon_code: "ZZQ" }, { adapter }),
    ).rejects.toMatchObject({ response: { status: 422 } });
    expect(adapter).toHaveBeenCalledTimes(1);
    expect(log).not.toHaveBeenCalled();
  });

  it("still logs an unexpected checkout quote failure", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const adapter = vi.fn<AxiosAdapter>(async (config) => {
      const response = { status: 500, statusText: "Internal Server Error", data: {}, headers: {}, config };
      throw new AxiosError("Server error", AxiosError.ERR_BAD_RESPONSE, config, undefined, response);
    });

    await expect(
      api.post("/checkout/quote", { session_id: "session-1", coupon_code: null }, { adapter }),
    ).rejects.toMatchObject({ response: { status: 500 } });
    expect(adapter).toHaveBeenCalledTimes(1);
    expect(log).toHaveBeenCalledWith("[api]", "POST", expect.stringContaining("/checkout/quote"), 500, {});
  });

  it("still logs a 422 from a non-quote checkout request", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const adapter = vi.fn<AxiosAdapter>(async (config) => {
      const response = { status: 422, statusText: "Unprocessable Entity", data: { message: "Fixture" }, headers: {}, config };
      throw new AxiosError("Request failed", AxiosError.ERR_BAD_REQUEST, config, undefined, response);
    });

    await expect(
      api.post("/checkout", { session_id: "session-1" }, { adapter }),
    ).rejects.toMatchObject({ response: { status: 422 } });
    expect(adapter).toHaveBeenCalledTimes(1);
    expect(log).toHaveBeenCalledWith("[api]", "POST", expect.stringContaining("/checkout"), 422, { message: "Fixture" });
  });
  it("still logs a checkout quote 422 through the global axios client", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const adapter = vi.fn<AxiosAdapter>(async (config) => {
      const response = {
        status: 422,
        statusText: "Unprocessable Entity",
        data: { message: 'Mã giảm giá "ZZQ" không tồn tại.', code: "discount_unknown" },
        headers: {},
        config,
      };
      throw new AxiosError("Request failed", AxiosError.ERR_BAD_REQUEST, config, undefined, response);
    });

    await expect(
      axios.post("/checkout/quote", { session_id: "session-1", coupon_code: "ZZQ" }, { adapter }),
    ).rejects.toMatchObject({ response: { status: 422 } });
    expect(adapter).toHaveBeenCalledTimes(1);
    expect(log).toHaveBeenCalledWith(
      "[axios]",
      "POST",
      expect.stringContaining("/checkout/quote"),
      422,
      expect.objectContaining({ code: "discount_unknown" }),
    );
  });

  it("does not log a handled superadmin user lock 422 but still rejects it", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const adapter = vi.fn<AxiosAdapter>(async (config) => {
      const response = {
        status: 422,
        statusText: "Unprocessable Entity",
        data: {
          message: "Dữ liệu không hợp lệ.",
          errors: { reason: ["Lý do khóa là bắt buộc."] },
        },
        headers: {},
        config,
      };
      throw new AxiosError("Request failed", AxiosError.ERR_BAD_REQUEST, config, undefined, response);
    });

    await expect(
      api.put(`${superadminEndpoint("users", 4242)}/lock`, { reason: "Fixture" }, { adapter }),
    ).rejects.toMatchObject({
      response: { status: 422, data: { errors: { reason: ["Lý do khóa là bắt buộc."] } } },
    });
    expect(adapter).toHaveBeenCalledTimes(1);
    expect(log).not.toHaveBeenCalled();
  });

  it.each([
    ["non-numeric id", "put", "/superadmin/users/abc/lock", 422],
    ["another endpoint", "put", "/superadmin/users/4242/unlock", 422],
    ["another method", "post", "/superadmin/users/4242/lock", 422],
    ["server error", "put", "/superadmin/users/4242/lock", 500],
  ])(
    "still logs a %s failure for the superadmin user lock route",
    async (_label, method, url, status) => {
      const log = vi.spyOn(console, "error").mockImplementation(() => {});
      const adapter = vi.fn<AxiosAdapter>(async (config) => {
        const response = { status, statusText: "Error", data: { message: "Fixture" }, headers: {}, config };
        throw new AxiosError("Request failed", AxiosError.ERR_BAD_REQUEST, config, undefined, response);
      });

      await expect(
        api.request({ method, url, data: { reason: "Fixture" }, adapter }),
      ).rejects.toMatchObject({ response: { status } });
      expect(adapter).toHaveBeenCalledTimes(1);
      expect(log).toHaveBeenCalledWith(
        "[api]",
        method.toUpperCase(),
        expect.stringContaining(url),
        status,
        { message: "Fixture" },
      );
    },
  );

  it("still logs a network failure on the superadmin user lock route", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const adapter = vi.fn<AxiosAdapter>(async (config) => {
      throw new AxiosError("Network Error", AxiosError.ERR_NETWORK, config);
    });

    await expect(
      api.put(`${superadminEndpoint("users", 4242)}/lock`, { reason: "Fixture" }, { adapter }),
    ).rejects.toMatchObject({ code: AxiosError.ERR_NETWORK });
    expect(adapter).toHaveBeenCalledTimes(1);
    expect(log).toHaveBeenCalledWith(
      "[api]",
      "PUT",
      expect.stringContaining("/superadmin/users/4242/lock"),
      "NETWORK_ERROR",
      "Network Error",
    );
  });
});
