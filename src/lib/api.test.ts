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

  it("builds the API base url from the current host", () => {
    setHostname("platform.localhost");
    expect(getApiBaseUrl()).toBe("http://platform.localhost:8000/api");
  });
});
