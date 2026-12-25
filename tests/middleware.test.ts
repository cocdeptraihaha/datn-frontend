import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";
import middleware, { config } from "@/middleware";

const nextResponse = vi.hoisted(() => {
  const rewriteState: { headers: Headers | null } = { headers: null };

  class MockNextResponse {
    body: unknown;
    status: number;
    headers: Headers;

    constructor(body?: BodyInit | null, init?: ResponseInit) {
      this.body = body ?? null;
      this.status = init?.status ?? 200;
      this.headers = new Headers(init?.headers);
    }

    static next = vi.fn(() => ({ type: "next" as const }));
    static redirect = vi.fn((url: URL) => ({ type: "redirect" as const, url: url.toString() }));
    static rewrite = vi.fn((url: URL, init?: { request?: { headers?: Headers } }) => {
      rewriteState.headers = init?.request?.headers ?? null;
      return { type: "rewrite" as const, url: url.toString() };
    });
  }

  return { MockNextResponse, rewriteState };
});

vi.mock("next/server", () => ({
  NextResponse: nextResponse.MockNextResponse,
}));

const request = (url: string, host: string) =>
  ({
    nextUrl: new URL(url),
    url,
    headers: new Headers({ host }),
  }) as unknown as NextRequest;

const backendStatus = (status: number) => ({ status, body: null }) as unknown as Response;

describe("middleware host routing", () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    nextResponse.rewriteState.headers = null;
    vi.stubEnv("NEXT_PUBLIC_ROOT_DOMAIN", "localhost");
    vi.stubEnv("NEXT_PUBLIC_PLATFORM_DOMAIN", "platform.localhost");
    vi.stubEnv("BACKEND_API_URL", "http://api.internal.test/api");
    fetchMock.mockResolvedValue(backendStatus(204));
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("serves root-host routes including admin and login without rewriting or checking the backend", async () => {
    expect(
      await middleware(request("http://localhost/admin/orders", "localhost:3000")),
    ).toEqual({ type: "next" });
    expect(
      await middleware(request("http://localhost/auth/login?switch=1", "localhost:3000")),
    ).toEqual({ type: "next" });
    expect(
      await middleware(request("http://127.0.0.1/admin", "127.0.0.1:3000")),
    ).toEqual({ type: "next" });
    expect(
      await middleware(request("http://www.localhost/", "www.localhost:3000")),
    ).toEqual({ type: "next" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("serves the exact public Tenantify privacy page on root and platform without changing tenant policy routing", async () => {
    expect(await middleware(request("http://localhost/privacy", "localhost:3000"))).toEqual({ type: "next" });
    expect(await middleware(request("http://platform.localhost/privacy", "platform.localhost:3000"))).toEqual({ type: "next" });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(await middleware(request("http://shop.localhost:3000/policies/privacy-policy", "shop.localhost:3000"))).toEqual({ type: "rewrite", url: "http://shop.localhost:3000/shop.localhost/policies/privacy-policy" });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("sends root-host superadmin traffic to the platform host and keeps the query", async () => {
    const result = await middleware(
      request("http://localhost/superadmin/tenants?page=2", "localhost:3000"),
    );

    expect(result).toEqual({
      type: "redirect",
      url: "http://platform.localhost:3000/superadmin/tenants?page=2",
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("allows platform login and superadmin but redirects other platform paths to root without a backend check", async () => {
    expect(
      await middleware(
        request("http://platform.localhost/superadmin/users", "platform.localhost:3000"),
      ),
    ).toEqual({ type: "next" });
    expect(
      await middleware(
        request("http://platform.localhost/auth/login?switch=1", "platform.localhost:3000"),
      ),
    ).toEqual({ type: "next" });
    expect(
      await middleware(
        request("http://platform.localhost/auth/register?next=1", "platform.localhost:3000"),
      ),
    ).toEqual({
      type: "redirect",
      url: "http://localhost:3000/auth/register?next=1",
    });
    expect(
      await middleware(request("http://platform.localhost/admin", "platform.localhost:3000")),
    ).toEqual({
      type: "redirect",
      url: "http://localhost:3000/admin",
    });
    expect(
      await middleware(request("http://platform.localhost/", "platform.localhost:3000")),
    ).toEqual({
      type: "redirect",
      url: "http://platform.localhost:3000/superadmin",
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("checks a known shop once and rewrites tenant-host storefront routes on port and query", async () => {
    expect(
      await middleware(
        request("http://shop.localhost:3000/products/tea?sort=new", "shop.localhost:3000"),
      ),
    ).toEqual({
      type: "rewrite",
      url: "http://shop.localhost:3000/shop.localhost/products/tea?sort=new",
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("http://api.internal.test/api/host-guard?host=shop.localhost");
    expect(init).toMatchObject({
      method: "GET",
      cache: "no-store",
      credentials: "omit",
      redirect: "manual",
      headers: { Accept: "application/json" },
    });
    expect(JSON.stringify(init.headers)).not.toMatch(/cookie|authorization/i);

    expect(
      await middleware(
        request("http://shop.localhost:3000/?q=tea", "shop.localhost:3000"),
      ),
    ).toEqual({
      type: "rewrite",
      url: "http://shop.localhost:3000/shop.localhost?q=tea",
    });
  });

  it("checks a known shop once before preserving tenant-host admin/auth and superadmin redirects", async () => {
    expect(
      await middleware(
        request("http://shop.localhost:3000/admin/orders?page=2", "shop.localhost:3000"),
      ),
    ).toEqual({
      type: "redirect",
      url: "http://localhost:3000/admin/orders?page=2",
    });
    expect(
      await middleware(request("http://shop.localhost:3000/auth/login", "shop.localhost:3000")),
    ).toEqual({
      type: "redirect",
      url: "http://localhost:3000/auth/login",
    });
    expect(
      await middleware(
        request("http://shop.localhost:3000/superadmin/tenants?x=1", "shop.localhost:3000"),
      ),
    ).toEqual({
      type: "redirect",
      url: "http://platform.localhost:3000/superadmin/tenants?x=1",
    });
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      "http://api.internal.test/api/host-guard?host=shop.localhost",
      "http://api.internal.test/api/host-guard?host=shop.localhost",
      "http://api.internal.test/api/host-guard?host=shop.localhost",
    ]);
  });

  it("returns standalone 404 for unknown shop admin, auth and superadmin links after one check each", async () => {
    fetchMock.mockResolvedValue(backendStatus(404));

    for (const pathname of [
      "/admin/orders?page=2",
      "/auth/login",
      "/superadmin/tenants?x=1",
    ]) {
      const result = await middleware(
        request(`http://ghost.localhost:3000${pathname}`, "ghost.localhost:3000"),
      );

      expect(result).toBeInstanceOf(nextResponse.MockNextResponse);
      expect(result.status).toBe(404);
      expect(result.headers.get("content-type")).toBe("text/html; charset=utf-8");
      expect(result.headers.get("cache-control")).toBe("no-store");
      expect(String(result.body)).toContain("Cửa hàng không tồn tại");
    }

    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      "http://api.internal.test/api/host-guard?host=ghost.localhost",
      "http://api.internal.test/api/host-guard?host=ghost.localhost",
      "http://api.internal.test/api/host-guard?host=ghost.localhost",
    ]);
  });

  it("returns a standalone Vietnamese 404 HTML page with a root link for an unknown shop", async () => {
    fetchMock.mockResolvedValue(backendStatus(404));

    const result = await middleware(
      request("http://ghost.localhost:3000/products/tea?sort=new", "ghost.localhost:3000"),
    );

    expect(result).toBeInstanceOf(nextResponse.MockNextResponse);
    expect(result.status).toBe(404);
    expect(result.headers.get("content-type")).toBe("text/html; charset=utf-8");
    expect(result.headers.get("cache-control")).toBe("no-store");
    expect(result.headers.get("x-content-type-options")).toBe("nosniff");

    const body = String(result.body);
    expect(body).toContain('lang="vi"');
    expect(body).toContain("Cửa hàng không tồn tại");
    expect(body).toContain('href="http://localhost:3000/"');
    expect(body).toContain("Về trang chủ");
    expect(body).not.toContain("ghost.localhost");
    expect(body).not.toContain("<script");

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith(
      "http://api.internal.test/api/host-guard?host=ghost.localhost",
      expect.any(Object),
    );
  });

  it("fails with a standalone 503 page on transport, timeout, redirect or unexpected backend responses", async () => {
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    fetchMock.mockRejectedValueOnce(new Error("connection refused"));
    const transportFailure = await middleware(
      request("http://shop.localhost/products", "shop.localhost:3000"),
    );
    expect(transportFailure.status).toBe(503);
    expect(transportFailure.headers.get("content-type")).toBe("text/html; charset=utf-8");
    expect(transportFailure.headers.get("cache-control")).toBe("no-store");
    expect(String(transportFailure.body)).toContain("Chưa thể kiểm tra cửa hàng");
    expect(String(transportFailure.body)).toContain("http://localhost:3000/");

    fetchMock.mockRejectedValueOnce(new Error("connection refused"));
    const redirectFailure = await middleware(
      request("http://shop.localhost/admin", "shop.localhost:3000"),
    );
    expect(redirectFailure.status).toBe(503);
    expect(String(redirectFailure.body)).toContain("Chưa thể kiểm tra cửa hàng");

    for (const status of [302, 429, 500]) {
      fetchMock.mockResolvedValueOnce(backendStatus(status));
      const result = await middleware(
        request("http://shop.localhost/products", "shop.localhost:3000"),
      );
      expect(result.status).toBe(503);
    }

    expect(consoleSpy).toHaveBeenCalled();
    consoleSpy.mockRestore();
  });

  it("fails closed with 503 without calling the network when BACKEND_API_URL is missing", async () => {
    vi.stubEnv("BACKEND_API_URL", "");
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    const result = await middleware(
      request("http://shop.localhost/products", "shop.localhost:3000"),
    );

    expect(result.status).toBe(503);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(consoleSpy).toHaveBeenCalledWith("[host-guard] BACKEND_API_URL is missing or invalid");

    vi.stubEnv("BACKEND_API_URL", "file:///etc/hosts");
    const invalid = await middleware(
      request("http://shop.localhost/products", "shop.localhost:3000"),
    );
    expect(invalid.status).toBe(503);
    expect(fetchMock).not.toHaveBeenCalled();
    consoleSpy.mockRestore();
  });

  it("returns 404 without a backend check for reserved or malformed tenant-shaped hosts", async () => {
    for (const host of ["api.localhost:3000", "ipn-sandbox.localhost:3000", "bad_host.localhost:3000"]) {
      const result = await middleware(
        request(`http://${host}/products`, host),
      );
      expect(result.status).toBe(404);
    }

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("allows the internal rewrite re-entry with its signed marker scoped to that shop path", async () => {
    await middleware(
      request("http://shop.localhost:3000/products/tea?sort=new", "shop.localhost:3000"),
    );

    const marker = nextResponse.rewriteState.headers?.get("x-datn-storefront-rewrite");
    expect(marker).toBeTruthy();
    expect(marker?.endsWith(":shop.localhost")).toBe(true);

    const internalHeaders = new Headers({
      host: "localhost:3000",
      "x-datn-storefront-rewrite": marker ?? "",
    });
    const internal = await middleware({
      nextUrl: new URL("http://localhost:3000/shop.localhost/products/tea?sort=new"),
      url: "http://localhost:3000/shop.localhost/products/tea?sort=new",
      headers: internalHeaders,
    } as unknown as NextRequest);

    expect(internal).toEqual({ type: "next" });
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const otherPath = await middleware({
      nextUrl: new URL("http://localhost:3000/other.localhost/products/tea?sort=new"),
      url: "http://localhost:3000/other.localhost/products/tea?sort=new",
      headers: internalHeaders,
    } as unknown as NextRequest);

    expect(otherPath.status).toBe(404);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const spoofed = await middleware({
      nextUrl: new URL("http://localhost:3000/shop.localhost/products/tea?sort=new"),
      url: "http://localhost:3000/shop.localhost/products/tea?sort=new",
      headers: new Headers({
        host: "localhost:3000",
        "x-datn-storefront-rewrite": "spoofed-marker",
      }),
    } as unknown as NextRequest);

    expect(spoofed.status).toBe(404);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("does not cache negative results across navigations", async () => {
    fetchMock.mockResolvedValueOnce(backendStatus(404));
    const first = await middleware(
      request("http://shop.localhost:3000/products", "shop.localhost:3000"),
    );
    expect(first.status).toBe(404);

    fetchMock.mockResolvedValueOnce(backendStatus(204));
    const second = await middleware(
      request("http://shop.localhost:3000/products", "shop.localhost:3000"),
    );
    expect(second).toEqual({
      type: "rewrite",
      url: "http://shop.localhost:3000/shop.localhost/products",
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("blocks direct storefront paths on root and non-shop hosts without a backend check", async () => {
    for (const [url, host] of [
      ["http://localhost/shop.localhost/products/tea?sort=new", "localhost:3000"],
      ["http://localhost/shop%2Elocalhost/products", "localhost:3000"],
      ["http://localhost//shop.localhost/products", "localhost:3000"],
      ["http://unrecognized.example/shop.localhost/products", "unrecognized.example"],
    ]) {
      const result = await middleware(request(url, host));
      expect(result.status).toBe(404);
      expect(result.headers.get("content-type")).toBe("text/html; charset=utf-8");
    }

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("checks a shop host once and then blocks host-shaped direct paths", async () => {
    const result = await middleware(
      request("http://shop.localhost:3000/shop.localhost/products", "shop.localhost:3000"),
    );

    expect(result.status).toBe(404);
    expect(result.headers.get("content-type")).toBe("text/html; charset=utf-8");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith(
      "http://api.internal.test/api/host-guard?host=shop.localhost",
      expect.any(Object),
    );
  });

  it("keeps the matcher off static files while still matching host-shaped storefront paths", () => {
    const matcher = new RegExp(`^${config.matcher[0]}$`);

    expect(matcher.test("/shop.localhost")).toBe(true);
    expect(matcher.test("/shop.localhost/products/tea")).toBe(true);
    expect(matcher.test("/api/host-guard")).toBe(false);
    expect(matcher.test("/_next/static/chunk.js")).toBe(false);
    expect(matcher.test("/favicon.ico")).toBe(false);
    expect(matcher.test("/marketing/tenantify-studio.webp")).toBe(false);
  });
});
