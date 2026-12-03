import axios, { AxiosError, CanceledError, type AxiosAdapter } from "axios";
import { afterEach, describe, expect, it, vi } from "vitest";
import api, {
  TENANT_ID_KEY,
  getApiBaseUrl,
  getPlatformHost,
  isPlatformHost,
  isTenantHost,
} from "./api";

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
    const { getApiBaseUrl: getFreshApiBaseUrl } = await import("./api");
    setHostname("platform.localhost");
    expect(getFreshApiBaseUrl()).toBe("https://api.example.com/v1");
  });

  it("rewrites a 127.0.0.1 base with a nondefault port and path", async () => {
    vi.resetModules();
    vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "http://127.0.0.1:9000/api/v2");
    const { getApiBaseUrl: getFreshApiBaseUrl } = await import("./api");
    setHostname("platform.localhost");
    expect(getFreshApiBaseUrl()).toBe("http://platform.localhost:9000/api/v2");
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
});
