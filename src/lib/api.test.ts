import { afterEach, describe, expect, it } from "vitest";
import {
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
