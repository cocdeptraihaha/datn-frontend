import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, renderHook } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import type { Mock } from "vitest";
import api from "@/lib/api";
import { queryKeys } from "@/lib/query-keys";
import { QueryWrapper } from "../../support/test-utils";
import {
  ADMIN_SESSION_RETRY_DELAYS_MS,
  useAdminSessionGuard,
} from "@/components/admin/AdminSessionGuard";

vi.mock("@/lib/api", () => ({
  default: { get: vi.fn() },
}));

const getRequest = api.get as unknown as Mock;
const originalLocation = window.location;
const originalVisibility = Object.getOwnPropertyDescriptor(document, "visibilityState");

const ACTIVE_SESSION_HOURS = 2;

const activePayload = (hours = ACTIVE_SESSION_HOURS) => ({
  data: { data: { id: 1, email: "owner@example.com" } },
  meta: { expires_at: new Date(Date.now() + hours * 60 * 60 * 1000).toISOString() },
});

const expiredPayload = () => ({
  data: { data: { id: 1, email: "owner@example.com" } },
  meta: { expires_at: new Date(Date.now() - 1000).toISOString() },
});

const setLocation = (pathname = "/admin/orders") => {
  const replace = vi.fn();
  Object.defineProperty(window, "location", {
    configurable: true,
    value: { ...originalLocation, pathname, hostname: "localhost", replace },
  });
  return replace;
};

const dispatchStorage = (key: string, value: string | null) => {
  const oldValue = localStorage.getItem(key);
  if (value === null) localStorage.removeItem(key);
  else localStorage.setItem(key, value);
  window.dispatchEvent(new StorageEvent("storage", { key, oldValue, newValue: value }));
};

const setVisibility = (value: "visible" | "hidden") => {
  Object.defineProperty(document, "visibilityState", {
    configurable: true,
    value,
  });
};

const flush = async () => {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(0);
  });
};

const deferred = <T,>() => {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};

describe("useAdminSessionGuard", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-20T00:00:00.000Z"));
    getRequest.mockReset();
    localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
    Object.defineProperty(window, "location", {
      configurable: true,
      value: originalLocation,
    });
    if (originalVisibility) {
      Object.defineProperty(document, "visibilityState", originalVisibility);
    } else {
      delete (document as unknown as { visibilityState?: string }).visibilityState;
    }
  });

  it("clears a stale tenant and redirects without requesting when the token is missing", async () => {
    const replace = setLocation();
    localStorage.setItem("tenant_id", "stale-shop");

    renderHook(() => useAdminSessionGuard(), { wrapper: QueryWrapper });
    await flush();

    expect(getRequest).not.toHaveBeenCalled();
    expect(localStorage.getItem("tenant_id")).toBeNull();
    expect(replace).toHaveBeenCalledExactlyOnceWith("/auth/login");
  });

  it("checks /auth/me on entry and redirects when meta.expires_at is already in the past", async () => {
    const replace = setLocation();
    localStorage.setItem("access_token", "token-a");
    localStorage.setItem("tenant_id", "shop-a");
    getRequest.mockResolvedValue({ data: expiredPayload() });

    renderHook(() => useAdminSessionGuard(), { wrapper: QueryWrapper });
    await flush();

    expect(getRequest).toHaveBeenCalledWith("/auth/me");
    expect(localStorage.getItem("access_token")).toBeNull();
    expect(localStorage.getItem("tenant_id")).toBeNull();
    expect(replace).toHaveBeenCalledExactlyOnceWith("/auth/login");
  });

  it("expires the session while idle based on meta.expires_at", async () => {
    const replace = setLocation();
    localStorage.setItem("access_token", "token-a");
    localStorage.setItem("tenant_id", "shop-a");
    getRequest.mockResolvedValue({
      data: {
        data: { id: 1 },
        meta: { expires_at: new Date(Date.now() + 5000).toISOString() },
      },
    });

    renderHook(() => useAdminSessionGuard(), { wrapper: QueryWrapper });
    await flush();

    expect(getRequest).toHaveBeenCalledTimes(1);
    expect(replace).not.toHaveBeenCalled();
    expect(localStorage.getItem("access_token")).toBe("token-a");

    await act(async () => {
      await vi.advanceTimersByTimeAsync(4999);
    });
    expect(getRequest).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem("access_token")).toBe("token-a");
    expect(replace).not.toHaveBeenCalled();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1);
    });
    expect(getRequest).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem("access_token")).toBeNull();
    expect(localStorage.getItem("tenant_id")).toBeNull();
    expect(replace).toHaveBeenCalledExactlyOnceWith("/auth/login");
  });

  it("retries an initial network failure with bounded backoff and then learns the expiry while idle", async () => {
    const replace = setLocation();
    localStorage.setItem("access_token", "token-a");
    localStorage.setItem("tenant_id", "shop-a");
    getRequest
      .mockRejectedValueOnce(new Error("Network Error"))
      .mockResolvedValueOnce({
        data: {
          data: { id: 1 },
          meta: { expires_at: new Date(Date.now() + 9000).toISOString() },
        },
      });

    renderHook(() => useAdminSessionGuard(), { wrapper: QueryWrapper });
    await flush();

    expect(getRequest).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem("access_token")).toBe("token-a");
    expect(replace).not.toHaveBeenCalled();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(ADMIN_SESSION_RETRY_DELAYS_MS[0] - 1);
    });
    expect(getRequest).toHaveBeenCalledTimes(1);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1);
    });
    expect(getRequest).toHaveBeenCalledTimes(2);
    expect(localStorage.getItem("access_token")).toBe("token-a");
    expect(replace).not.toHaveBeenCalled();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(6999);
    });
    expect(getRequest).toHaveBeenCalledTimes(2);
    expect(localStorage.getItem("access_token")).toBe("token-a");

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1);
    });
    expect(getRequest).toHaveBeenCalledTimes(2);
    expect(localStorage.getItem("access_token")).toBeNull();
    expect(localStorage.getItem("tenant_id")).toBeNull();
    expect(replace).toHaveBeenCalledExactlyOnceWith("/auth/login");
  });

  it("stops after bounded retries when an outage persists and keeps the session", async () => {
    const replace = setLocation();
    localStorage.setItem("access_token", "token-a");
    localStorage.setItem("tenant_id", "shop-a");
    getRequest.mockRejectedValue({ response: { status: 503 } });

    renderHook(() => useAdminSessionGuard(), { wrapper: QueryWrapper });
    await flush();
    expect(getRequest).toHaveBeenCalledTimes(1);

    for (const delay of ADMIN_SESSION_RETRY_DELAYS_MS) {
      await act(async () => {
        await vi.advanceTimersByTimeAsync(delay);
      });
    }

    const totalAttempts = 1 + ADMIN_SESSION_RETRY_DELAYS_MS.length;
    expect(getRequest).toHaveBeenCalledTimes(totalAttempts);
    expect(localStorage.getItem("access_token")).toBe("token-a");
    expect(localStorage.getItem("tenant_id")).toBe("shop-a");
    expect(replace).not.toHaveBeenCalled();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(60_000);
    });
    expect(getRequest).toHaveBeenCalledTimes(totalAttempts);
    expect(localStorage.getItem("access_token")).toBe("token-a");
    expect(replace).not.toHaveBeenCalled();
  });

  it("rechecks a changed storage token directly without storing raw tokens in query keys", async () => {
    const replace = setLocation();
    localStorage.setItem("access_token", "token-a");
    localStorage.setItem("tenant_id", "shop-a");
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false, gcTime: Infinity } },
    });
    const Wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
    const payloadB = {
      data: { data: { id: 2, email: "second@example.com" } },
      meta: { expires_at: new Date(Date.now() + 60 * 60 * 1000).toISOString() },
    };
    getRequest.mockImplementation(async (url: string) => {
      if (url !== "/auth/me") throw new Error(`Unexpected ${url}`);
      if (getRequest.mock.calls.length === 1) {
        return { data: activePayload() };
      }
      return { data: payloadB };
    });

    renderHook(() => useAdminSessionGuard(), { wrapper: Wrapper });
    await flush();
    expect(getRequest).toHaveBeenCalledTimes(1);

    await act(async () => {
      dispatchStorage("access_token", "token-b");
      await vi.advanceTimersByTimeAsync(0);
    });

    expect(getRequest).toHaveBeenCalledTimes(2);
    const serializedKeys = JSON.stringify(
      client.getQueryCache().getAll().map((query) => query.queryKey),
    );
    expect(serializedKeys).not.toContain("token-a");
    expect(serializedKeys).not.toContain("token-b");
    expect(client.getQueryData(queryKeys.authMe)).toEqual(payloadB);
    expect(localStorage.getItem("access_token")).toBe("token-b");
    expect(replace).not.toHaveBeenCalled();
  });

  it("ignores a stale direct storage-switch response after the token changes again", async () => {
    const replace = setLocation();
    localStorage.setItem("access_token", "token-a");
    localStorage.setItem("tenant_id", "shop-a");
    getRequest.mockResolvedValueOnce({ data: activePayload() });

    renderHook(() => useAdminSessionGuard(), { wrapper: QueryWrapper });
    await flush();
    expect(getRequest).toHaveBeenCalledTimes(1);

    const tokenBResponse = deferred<{ data: unknown }>();
    getRequest.mockReturnValueOnce(tokenBResponse.promise);
    await act(async () => {
      dispatchStorage("access_token", "token-b");
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(getRequest).toHaveBeenCalledTimes(2);

    getRequest.mockResolvedValueOnce({
      data: {
        data: { id: 3 },
        meta: { expires_at: new Date(Date.now() + 60 * 60 * 1000).toISOString() },
      },
    });
    await act(async () => {
      dispatchStorage("access_token", "token-c");
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(getRequest).toHaveBeenCalledTimes(3);
    expect(localStorage.getItem("access_token")).toBe("token-c");

    await act(async () => {
      tokenBResponse.resolve({
        data: {
          data: { id: 2 },
          meta: { expires_at: new Date(Date.now() - 1000).toISOString() },
        },
      });
      await vi.advanceTimersByTimeAsync(0);
    });

    expect(localStorage.getItem("access_token")).toBe("token-c");
    expect(localStorage.getItem("tenant_id")).toBe("shop-a");
    expect(replace).not.toHaveBeenCalled();
  });

  it("rechecks /auth/me on window focus and logs out on 401", async () => {
    const replace = setLocation();
    localStorage.setItem("access_token", "token-a");
    localStorage.setItem("tenant_id", "shop-a");
    getRequest.mockResolvedValueOnce({ data: activePayload() });

    renderHook(() => useAdminSessionGuard(), { wrapper: QueryWrapper });
    await flush();
    expect(replace).not.toHaveBeenCalled();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(10_001);
    });
    getRequest.mockRejectedValueOnce({ response: { status: 401 } });

    await act(async () => {
      window.dispatchEvent(new Event("focus"));
      await vi.advanceTimersByTimeAsync(0);
    });

    expect(getRequest).toHaveBeenCalledTimes(2);
    expect(localStorage.getItem("access_token")).toBeNull();
    expect(localStorage.getItem("tenant_id")).toBeNull();
    expect(replace).toHaveBeenCalledExactlyOnceWith("/auth/login");
  });

  it("rechecks /auth/me when the tab becomes visible again", async () => {
    const replace = setLocation();
    localStorage.setItem("access_token", "token-a");
    localStorage.setItem("tenant_id", "shop-a");
    setVisibility("hidden");
    getRequest.mockResolvedValueOnce({ data: activePayload() });

    renderHook(() => useAdminSessionGuard(), { wrapper: QueryWrapper });
    await flush();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(10_001);
    });
    getRequest.mockRejectedValueOnce({ response: { status: 401 } });

    await act(async () => {
      setVisibility("visible");
      document.dispatchEvent(new Event("visibilitychange"));
      await vi.advanceTimersByTimeAsync(0);
    });

    expect(getRequest).toHaveBeenCalledTimes(2);
    expect(localStorage.getItem("access_token")).toBeNull();
    expect(localStorage.getItem("tenant_id")).toBeNull();
    expect(replace).toHaveBeenCalledExactlyOnceWith("/auth/login");
  });

  it.each([
    ["403", { response: { status: 403 } }],
    ["500", { response: { status: 500 } }],
    ["network", new Error("Network Error")],
  ])("keeps the session when a focus recheck fails with %s", async (_label, failure) => {
    const replace = setLocation();
    localStorage.setItem("access_token", "token-a");
    localStorage.setItem("tenant_id", "shop-a");
    getRequest.mockResolvedValueOnce({ data: activePayload() });

    renderHook(() => useAdminSessionGuard(), { wrapper: QueryWrapper });
    await flush();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(10_001);
    });
    getRequest.mockRejectedValueOnce(failure);

    await act(async () => {
      window.dispatchEvent(new Event("focus"));
      await vi.advanceTimersByTimeAsync(0);
    });

    expect(localStorage.getItem("access_token")).toBe("token-a");
    expect(localStorage.getItem("tenant_id")).toBe("shop-a");
    expect(replace).not.toHaveBeenCalled();
  });

  it("coalesces focus and visibility rechecks instead of issuing duplicate requests", async () => {
    setLocation();
    localStorage.setItem("access_token", "token-a");
    getRequest.mockResolvedValue({ data: activePayload() });

    renderHook(() => useAdminSessionGuard(), { wrapper: QueryWrapper });
    await flush();
    expect(getRequest).toHaveBeenCalledTimes(1);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(10_001);
    });
    await act(async () => {
      window.dispatchEvent(new Event("focus"));
      setVisibility("visible");
      document.dispatchEvent(new Event("visibilitychange"));
      await vi.advanceTimersByTimeAsync(0);
    });

    expect(getRequest).toHaveBeenCalledTimes(2);
  });

  it("ignores a late response from a previous token after storage switches sessions", async () => {
    const replace = setLocation();
    localStorage.setItem("access_token", "token-a");
    localStorage.setItem("tenant_id", "shop-a");

    const lateResponse = deferred<{ data: ReturnType<typeof expiredPayload> }>();
    getRequest.mockImplementation((url: string) => {
      if (url !== "/auth/me") return Promise.reject(new Error(`Unexpected ${url}`));
      if (getRequest.mock.calls.length === 1) return lateResponse.promise;
      return Promise.resolve({
        data: {
          data: { id: 2 },
          meta: { expires_at: new Date(Date.now() + 60 * 60 * 1000).toISOString() },
        },
      });
    });

    renderHook(() => useAdminSessionGuard(), { wrapper: QueryWrapper });
    await flush();
    expect(getRequest).toHaveBeenCalledTimes(1);

    await act(async () => {
      dispatchStorage("access_token", "token-b");
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(getRequest).toHaveBeenCalledTimes(2);
    expect(localStorage.getItem("access_token")).toBe("token-b");

    await act(async () => {
      lateResponse.resolve({ data: expiredPayload() });
      await vi.advanceTimersByTimeAsync(0);
    });

    expect(localStorage.getItem("access_token")).toBe("token-b");
    expect(localStorage.getItem("tenant_id")).toBe("shop-a");
    expect(replace).not.toHaveBeenCalled();
  });

  it("clears the session and redirects when another tab removes the token", async () => {
    const replace = setLocation();
    localStorage.setItem("access_token", "token-a");
    localStorage.setItem("tenant_id", "shop-a");
    getRequest.mockResolvedValue({ data: activePayload() });

    renderHook(() => useAdminSessionGuard(), { wrapper: QueryWrapper });
    await flush();
    expect(getRequest).toHaveBeenCalledTimes(1);

    await act(async () => {
      dispatchStorage("access_token", null);
      await vi.advanceTimersByTimeAsync(0);
    });

    expect(getRequest).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem("access_token")).toBeNull();
    expect(localStorage.getItem("tenant_id")).toBeNull();
    expect(replace).toHaveBeenCalledExactlyOnceWith("/auth/login");
  });
});
