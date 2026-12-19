import { afterEach, describe, expect, it, vi } from "vitest";
import {
  buildStoreDomain,
  buildStoreUrl,
  getStoreDomainSuffix,
  getStoreUrlPreview,
  resolveStoreUrl,
} from "@/lib/store-url";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("store-url", () => {
  it("uses HTTP and the local dev port for localhost root domains", () => {
    vi.stubEnv("NEXT_PUBLIC_ROOT_DOMAIN", "localhost");

    expect(getStoreDomainSuffix()).toBe(".localhost");
    expect(buildStoreDomain("giay-nam")).toBe("giay-nam.localhost");
    expect(buildStoreUrl("giay-nam", { location: { port: "3000" } })).toBe(
      "http://giay-nam.localhost:3000",
    );
    expect(getStoreUrlPreview("", { location: { port: "" } })).toBe(
      "http://ten-cua-hang.localhost:3000",
    );
  });

  it("uses HTTPS without a port for VPS root domains", () => {
    vi.stubEnv("NEXT_PUBLIC_ROOT_DOMAIN", "tenantify.id.vn");

    expect(getStoreDomainSuffix()).toBe(".tenantify.id.vn");
    expect(buildStoreDomain("giay-nam")).toBe("giay-nam.tenantify.id.vn");
    expect(buildStoreUrl("giay-nam", { location: { port: "3000" } })).toBe(
      "https://giay-nam.tenantify.id.vn",
    );
    expect(getStoreUrlPreview("giay-nam", { location: { port: "3000" } })).toBe(
      "https://giay-nam.tenantify.id.vn",
    );
  });

  it("normalizes the backend store_url protocol and local port", () => {
    expect(
      resolveStoreUrl("my-shop", "http://my-shop.localhost", {
        rootDomain: "localhost",
        location: { port: "3000" },
      }),
    ).toBe("http://my-shop.localhost:3000");

    expect(
      resolveStoreUrl("my-shop", "http://my-shop.tenantify.id.vn", {
        rootDomain: "tenantify.id.vn",
        location: { port: "3000" },
      }),
    ).toBe("https://my-shop.tenantify.id.vn");
  });

  it("falls back to localhost when the root domain env is missing", () => {
    vi.stubEnv("NEXT_PUBLIC_ROOT_DOMAIN", "");

    expect(getStoreDomainSuffix()).toBe(".localhost");
    expect(buildStoreUrl("my-shop", { location: { port: "3000" } })).toBe(
      "http://my-shop.localhost:3000",
    );
  });
});
