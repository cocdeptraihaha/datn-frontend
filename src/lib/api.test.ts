import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  CENTRAL_ORIGIN_KEY,
  consumeAccessTokenFromUrl,
  extractAccessTokenFromHash,
} from "./api";

describe("extractAccessTokenFromHash", () => {
  it("reads and decodes the token from the URL fragment", () => {
    expect(extractAccessTokenFromHash("#access_token=12%7Cabc123")).toBe(
      "12|abc123",
    );
  });

  it("ignores fragments without a token", () => {
    expect(extractAccessTokenFromHash("")).toBeNull();
    expect(extractAccessTokenFromHash("#foo=bar")).toBeNull();
    expect(extractAccessTokenFromHash("access_token=12|abc")).toBeNull();
  });
});

describe("consumeAccessTokenFromUrl", () => {
  const originalLocation = window.location;

  const setLocation = (hash: string, pathname = "/admin") => {
    Object.defineProperty(window, "location", {
      configurable: true,
      value: { hash, pathname, search: "" },
    });
  };

  beforeEach(() => {
    const storage = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => storage.set(key, value),
      removeItem: (key: string) => storage.delete(key),
      clear: () => storage.clear(),
    });
    vi.spyOn(window.history, "replaceState").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    Object.defineProperty(window, "location", {
      configurable: true,
      value: originalLocation,
    });
  });

  it("persists the token for the current origin and removes it from the URL", () => {
    setLocation("#access_token=12%7Cabc123");

    expect(consumeAccessTokenFromUrl()).toBe("12|abc123");
    expect(localStorage.getItem("access_token")).toBe("12|abc123");
    expect(window.history.replaceState).toHaveBeenCalledWith(null, "", "/admin");
  });

  it("does nothing when the URL has no token", () => {
    setLocation("");

    expect(consumeAccessTokenFromUrl()).toBeNull();
    expect(localStorage.getItem("access_token")).toBeNull();
    expect(window.history.replaceState).not.toHaveBeenCalled();
  });

  it("remembers the central origin handed over in the fragment", () => {
    setLocation(
      "#access_token=12%7Cabc123&central_origin=http%3A%2F%2Fapp.localhost%3A3000",
    );

    consumeAccessTokenFromUrl();

    expect(localStorage.getItem(CENTRAL_ORIGIN_KEY)).toBe(
      "http://app.localhost:3000",
    );
  });

  it("ignores a handed-over origin that is not a central host", () => {
    setLocation(
      "#access_token=12%7Cabc123&central_origin=https%3A%2F%2Fevil.example",
    );

    consumeAccessTokenFromUrl();

    expect(localStorage.getItem(CENTRAL_ORIGIN_KEY)).toBeNull();
  });
});
