import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import type { Mock } from "vitest";
import {
  belongsToCurrentHost,
  resolveActiveTenantId,
  useStoreStatus,
} from "./useStoreStatus";
import api, { isTenantHost, TENANT_ID_KEY } from "@/lib/api";
import { QueryWrapper } from "@/test-utils";

vi.mock("@/lib/api", () => ({
  default: { get: vi.fn() },
  isTenantHost: vi.fn(),
  TENANT_ID_KEY: "tenant_id",
}));

const meRequest = api.get as unknown as Mock;
const tenantHostCheck = vi.mocked(isTenantHost);

const originalLocation = window.location;

// jsdom của môi trường test hiện tại không cung cấp localStorage.
const storage = new Map<string, string>();
const localStorageMock = {
  getItem: (key: string) => storage.get(key) ?? null,
  setItem: (key: string, value: string) => {
    storage.set(key, value);
  },
  removeItem: (key: string) => {
    storage.delete(key);
  },
  clear: () => {
    storage.clear();
  },
};

const setHostname = (hostname: string) => {
  Object.defineProperty(window, "location", {
    configurable: true,
    value: { ...originalLocation, hostname },
  });
};

const mockTenants = (tenants: unknown[]) => {
  meRequest.mockResolvedValue({ data: { data: { tenants } } });
};

describe("belongsToCurrentHost", () => {
  it("matches a tenant by its subdomain id", () => {
    expect(belongsToCurrentHost([{ id: "shopld" }], "shopld.localhost")).toBe(
      true,
    );
  });

  it("matches a tenant by its registered domain", () => {
    expect(
      belongsToCurrentHost(
        [{ id: "abc", domains: [{ domain: "shop.example.com" }] }],
        "shop.example.com",
      ),
    ).toBe(true);
  });

  it("rejects tenants that do not belong to the current host", () => {
    expect(belongsToCurrentHost([{ id: "other" }], "shopld.localhost")).toBe(
      false,
    );
    expect(belongsToCurrentHost([], "shopld.localhost")).toBe(false);
  });
});

describe("resolveActiveTenantId", () => {
  it("keeps a remembered membership instead of the first of several", () => {
    expect(resolveActiveTenantId([{ id: "shop-a" }, { id: "shop-b" }], "shop-b")).toBe(
      "shop-b",
    );
  });

  it("selects the only membership when there is no valid memory", () => {
    expect(resolveActiveTenantId([{ id: "only" }], null)).toBe("only");
    expect(resolveActiveTenantId([{ id: "only" }], "revoked")).toBe("only");
  });

  it("does not pin the first of several without a valid memory", () => {
    expect(resolveActiveTenantId([{ id: "shop-a" }, { id: "shop-b" }], null)).toBeNull();
    expect(
      resolveActiveTenantId([{ id: "shop-a" }, { id: "shop-b" }], "revoked"),
    ).toBeNull();
  });
});

describe("useStoreStatus", () => {
  beforeEach(() => {
    storage.clear();
    vi.stubGlobal("localStorage", localStorageMock);
    tenantHostCheck.mockReturnValue(false);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    Object.defineProperty(window, "location", {
      configurable: true,
      value: originalLocation,
    });
  });

  it("reports no-store on the central host when the account has no store", async () => {
    localStorage.setItem(TENANT_ID_KEY, "shopld.localhost");
    mockTenants([]);

    const { result } = renderHook(() => useStoreStatus(), { wrapper: QueryWrapper });

    await waitFor(() => expect(result.current).toBe("no-store"));
    expect(localStorage.getItem(TENANT_ID_KEY)).toBeNull();
  });

  it("remembers the store id on the central host", async () => {
    mockTenants([{ id: "shopld", domains: [{ domain: "shopld.localhost" }] }]);

    const { result } = renderHook(() => useStoreStatus(), { wrapper: QueryWrapper });

    await waitFor(() => expect(result.current).toBe("has-store"));
    expect(localStorage.getItem(TENANT_ID_KEY)).toBe("shopld");
  });

  it("keeps the remembered store when it is still a membership", async () => {
    localStorage.setItem(TENANT_ID_KEY, "shop-b");
    mockTenants([
      { id: "shop-a", domains: [{ domain: "a.localhost" }] },
      { id: "shop-b", domains: [{ domain: "b.localhost" }] },
    ]);

    const { result } = renderHook(() => useStoreStatus(), { wrapper: QueryWrapper });

    await waitFor(() => expect(result.current).toBe("has-store"));
    expect(localStorage.getItem(TENANT_ID_KEY)).toBe("shop-b");
  });

  it("drops a remembered store that is no longer a membership", async () => {
    localStorage.setItem(TENANT_ID_KEY, "revoked");
    mockTenants([{ id: "shop-a" }, { id: "shop-b" }]);

    const { result } = renderHook(() => useStoreStatus(), { wrapper: QueryWrapper });

    await waitFor(() => expect(result.current).toBe("has-store"));
    expect(localStorage.getItem(TENANT_ID_KEY)).toBeNull();
  });

  it("reports no-access on a store subdomain when the account is not a member", async () => {
    setHostname("shopld.localhost");
    tenantHostCheck.mockReturnValue(true);
    mockTenants([{ id: "some-other-store" }]);

    const { result } = renderHook(() => useStoreStatus(), { wrapper: QueryWrapper });

    await waitFor(() => expect(result.current).toBe("no-access"));
  });

  it("reports has-store on a store subdomain when the account is a member", async () => {
    setHostname("shopld.localhost");
    tenantHostCheck.mockReturnValue(true);
    mockTenants([{ id: "shopld", domains: [{ domain: "shopld.localhost" }] }]);

    const { result } = renderHook(() => useStoreStatus(), { wrapper: QueryWrapper });

    await waitFor(() => expect(result.current).toBe("has-store"));
  });
});
