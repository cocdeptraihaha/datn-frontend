import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";
import middleware from "@/middleware";

const nextResponse = vi.hoisted(() => ({
  next: vi.fn(() => ({ type: "next" as const })),
  redirect: vi.fn((url: URL) => ({ type: "redirect" as const, url: url.toString() })),
  rewrite: vi.fn((url: URL) => ({ type: "rewrite" as const, url: url.toString() })),
}));

vi.mock("next/server", () => ({
  NextResponse: nextResponse,
}));

const request = (url: string, host: string) =>
  ({
    nextUrl: new URL(url),
    url,
    headers: new Headers({ host }),
  }) as unknown as NextRequest;

describe("middleware host routing", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("NEXT_PUBLIC_ROOT_DOMAIN", "localhost");
    vi.stubEnv("NEXT_PUBLIC_PLATFORM_DOMAIN", "platform.localhost");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("serves root-host routes including admin and login without rewriting", () => {
    expect(middleware(request("http://localhost/admin/orders", "localhost:3000"))).toEqual({
      type: "next",
    });
    expect(middleware(request("http://localhost/auth/login?switch=1", "localhost:3000"))).toEqual({
      type: "next",
    });
    expect(middleware(request("http://127.0.0.1/admin", "127.0.0.1:3000"))).toEqual({
      type: "next",
    });
  });

  it("sends root-host superadmin traffic to the platform host and keeps the query", () => {
    const result = middleware(
      request("http://localhost/superadmin/tenants?page=2", "localhost:3000"),
    );

    expect(result).toEqual({
      type: "redirect",
      url: "http://platform.localhost:3000/superadmin/tenants?page=2",
    });
  });

  it("allows platform login and superadmin but redirects other platform paths to root", () => {
    expect(
      middleware(
        request("http://platform.localhost/superadmin/users", "platform.localhost:3000"),
      ),
    ).toEqual({ type: "next" });
    expect(
      middleware(request("http://platform.localhost/auth/login?switch=1", "platform.localhost:3000")),
    ).toEqual({ type: "next" });
    expect(
      middleware(request("http://platform.localhost/auth/register?next=1", "platform.localhost:3000")),
    ).toEqual({
      type: "redirect",
      url: "http://localhost:3000/auth/register?next=1",
    });
    expect(middleware(request("http://platform.localhost/admin", "platform.localhost:3000"))).toEqual({
      type: "redirect",
      url: "http://localhost:3000/admin",
    });
    expect(middleware(request("http://platform.localhost/", "platform.localhost:3000"))).toEqual({
      type: "redirect",
      url: "http://platform.localhost:3000/superadmin",
    });
  });

  it("rewrites tenant-host storefront routes under the tenant segment and preserves query", () => {
    expect(
      middleware(
        request("http://shop.localhost:3000/products/tea?sort=new", "shop.localhost:3000"),
      ),
    ).toEqual({
      type: "rewrite",
      url: "http://shop.localhost:3000/shop.localhost/products/tea?sort=new",
    });
    expect(middleware(request("http://shop.localhost:3000/?q=tea", "shop.localhost:3000"))).toEqual({
      type: "rewrite",
      url: "http://shop.localhost:3000/shop.localhost?q=tea",
    });
  });

  it("redirects tenant-host admin/auth to root and superadmin to platform", () => {
    expect(
      middleware(request("http://shop.localhost/admin/orders?page=2", "shop.localhost:3000")),
    ).toEqual({
      type: "redirect",
      url: "http://localhost:3000/admin/orders?page=2",
    });
    expect(middleware(request("http://shop.localhost/auth/login", "shop.localhost:3000"))).toEqual({
      type: "redirect",
      url: "http://localhost:3000/auth/login",
    });
    expect(
      middleware(request("http://shop.localhost/superadmin/tenants?x=1", "shop.localhost:3000")),
    ).toEqual({
      type: "redirect",
      url: "http://platform.localhost:3000/superadmin/tenants?x=1",
    });
  });
});
