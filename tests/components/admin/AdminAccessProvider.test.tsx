import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { Mock } from "vitest";
import { toast } from "sonner";
import api from "@/lib/api";
import { queryKeys } from "@/lib/query-keys";
import { QueryWrapper } from "../../support/test-utils";
import { AdminAccessProvider, useAdminAccess } from "@/components/admin/AdminAccessProvider";

vi.mock("@/lib/api", () => ({
  TENANT_ID_KEY: "tenant_id",
  isTenantHost: () => false,
  default: { get: vi.fn() },
}));

vi.mock("sonner", () => ({
  toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() },
}));

const getRequest = api.get as unknown as Mock;

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <QueryWrapper>
    <AdminAccessProvider>{children}</AdminAccessProvider>
  </QueryWrapper>
);

const renderAccess = () => renderHook(() => useAdminAccess(), { wrapper });

const renderAccessWithClient = () => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  const Wrapper = ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={client}>
      <AdminAccessProvider>{children}</AdminAccessProvider>
    </QueryClientProvider>
  );
  return { client, ...renderHook(() => useAdminAccess(), { wrapper: Wrapper }) };
};

const twoStores = [
  { id: "shop1", name: "Cửa hàng Một", domain: "shop1.localhost", role: "owner" },
  { id: "shop2", name: "Cửa hàng Hai", domain: "shop2.localhost", role: "staff" },
];

const contextBody = (tenant: string, role: string, permissions: string[], name: string) => ({
  data: {
    data: {
      tenant,
      name,
      domain: `${tenant}.localhost`,
      role,
      permissions,
      stores: twoStores,
    },
  },
});

const deferred = <T,>() => {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
};

const mockAccess = (role: string, permissions: string[]) => {
  getRequest.mockImplementation((url: string) => {
    if (url === "/admin/access-context") {
      return Promise.resolve({
        data: {
          data: {
            tenant: "shop1",
            name: "Cửa hàng Một",
            domain: "shop1.localhost",
            role,
            permissions,
            stores: [
              { id: "shop1", name: "Cửa hàng Một", domain: "shop1.localhost", role },
              { id: "shop2", name: "Cửa hàng Hai", domain: "shop2.localhost", role: "staff" },
            ],
          },
        },
      });
    }
    return Promise.reject(new Error(`Unexpected request: ${url}`));
  });
};

describe("AdminAccessProvider", () => {
  beforeEach(() => {
    getRequest.mockReset();
    localStorage.clear();
  });

  it("uses server permissions and lets owner access manager sections", async () => {
    mockAccess("owner", ["*"]);

    const { result } = renderAccess();

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.role).toBe("owner");
    expect(result.current.tenantName).toBe("Cửa hàng Một");
    expect(result.current.domain).toBe("shop1.localhost");
    expect(result.current.tenantId).toBe("shop1");
    expect(result.current.stores).toHaveLength(2);
    expect(result.current.stores[1].name).toBe("Cửa hàng Hai");
    expect(result.current.can("dashboard.view")).toBe(true);
    expect(result.current.can("staff.manage")).toBe(true);
  });

  it("fails closed for staff permissions that are not granted", async () => {
    mockAccess("staff", ["orders.view", "site_pages.manage"]);

    const { result } = renderAccess();

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.role).toBe("staff");
    expect(result.current.can("site_pages.manage")).toBe(true);
    expect(result.current.can("orders.view")).toBe(true);
    expect(result.current.can("dashboard.view")).toBe(false);
    expect(result.current.can("staff.manage")).toBe(false);
  });

  it("fails closed when the access context cannot be loaded", async () => {
    getRequest.mockRejectedValue(new Error("network"));

    const { result } = renderAccess();

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.role).toBeNull();
    expect(result.current.can("products.view")).toBe(false);
  });

  it("exposes each store's own role and permission groups", async () => {
    getRequest.mockImplementation((url: string) => {
      if (url !== "/admin/access-context") {
        return Promise.reject(new Error(`Unexpected request: ${url}`));
      }
      return Promise.resolve({
        data: {
          data: {
            tenant: "shop1",
            name: "Cửa hàng Một",
            domain: "shop1.localhost",
            role: "owner",
            permissions: ["*"],
            stores: [
              { id: "shop1", name: "Cửa hàng Một", domain: "shop1.localhost", role: "owner", groups: null },
              { id: "shop2", name: "Cửa hàng Hai", domain: "shop2.localhost", role: "staff", groups: ["orders"] },
              { id: "shop3", name: "Cửa hàng Ba", domain: "shop3.localhost", role: "staff", groups: ["design"] },
            ],
          },
        },
      });
    });

    const { result } = renderAccess();

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.stores.map((store) => [store.role, store.groups])).toEqual([
      ["owner", null],
      ["staff", ["orders"]],
      ["staff", ["design"]],
    ]);
  });

  it("recovers from a stale remembered tenant by refetching without it", async () => {
    localStorage.setItem("tenant_id", "revoked");
    let calls = 0;

    getRequest.mockImplementation((url: string) => {
      if (url !== "/admin/access-context") {
        return Promise.reject(new Error(`Unexpected request: ${url}`));
      }
      calls += 1;
      if (calls === 1) {
        return Promise.reject({ response: { status: 403 } });
      }
      return Promise.resolve({
        data: {
          data: {
            tenant: "shop-a",
            name: "Shop A",
            domain: "a.localhost",
            role: "owner",
            permissions: ["*"],
            stores: [],
          },
        },
      });
    });

    const { result } = renderAccess();

    await waitFor(() => expect(result.current.role).toBe("owner"));
    expect(calls).toBe(2);
    expect(localStorage.getItem("tenant_id")).toBe("shop-a");
  });

  it("reads the committed flat access-context body", async () => {
    getRequest.mockResolvedValue({
      data: {
        tenant: "shop1",
        name: "Cửa hàng Một",
        domain: "shop1.localhost",
        role: "owner",
        permissions: ["*"],
        stores: [
          { id: "shop1", name: "Cửa hàng Một", domain: "shop1.localhost", role: "owner" },
        ],
      },
    });

    const { result } = renderAccess();

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.tenantId).toBe("shop1");
    expect(result.current.role).toBe("owner");
    expect(result.current.tenantName).toBe("Cửa hàng Một");
    expect(result.current.stores).toHaveLength(1);
    expect(result.current.can("dashboard.view")).toBe(true);
    await waitFor(() => expect(window.localStorage.getItem("tenant_id")).toBe("shop1"));
  });

  it("switches the active shop, pins the request and keeps the new context", async () => {
    getRequest.mockImplementation((url: string, config?: { headers?: Record<string, string> }) => {
      if (url !== "/admin/access-context") {
        return Promise.reject(new Error(`Unexpected request: ${url}`));
      }
      const tenant = config?.headers?.["X-Tenant-Id"] === "shop2" ? "shop2" : "shop1";
      return Promise.resolve({
        data: {
          data: {
            tenant,
            name: tenant === "shop2" ? "Cửa hàng Hai" : "Cửa hàng Một",
            domain: `${tenant}.localhost`,
            role: "owner",
            permissions: ["*"],
            stores: [
              { id: "shop1", name: "Cửa hàng Một", domain: "shop1.localhost", role: "owner" },
              { id: "shop2", name: "Cửa hàng Hai", domain: "shop2.localhost", role: "staff" },
            ],
          },
        },
      });
    });

    localStorage.setItem("access_token", "token-a");
    const { result } = renderAccess();

    await waitFor(() => expect(result.current.tenantId).toBe("shop1"));
    expect(localStorage.getItem("tenant_id")).toBe("shop1");

    let switched = false;
    await act(async () => {
      switched = await result.current.switchStore("shop2");
    });

    expect(switched).toBe(true);
    expect(getRequest).toHaveBeenLastCalledWith("/admin/access-context", {
      headers: { "X-Tenant-Id": "shop2" },
      timeout: 15000,
    });
    await waitFor(() => expect(result.current.tenantId).toBe("shop2"));
    expect(result.current.tenantName).toBe("Cửa hàng Hai");
    expect(localStorage.getItem("tenant_id")).toBe("shop2");
  });

  it("switches from an owner shop to a staff shop with that shop's permissions and clears old cache", async () => {
    getRequest.mockImplementation((url: string, config?: { headers?: Record<string, string> }) => {
      if (url !== "/admin/access-context") {
        return Promise.reject(new Error(`Unexpected request: ${url}`));
      }
      if (config?.headers?.["X-Tenant-Id"] === "shop2") {
        return Promise.resolve(contextBody("shop2", "staff", ["orders.view"], "Cửa hàng Hai"));
      }
      return Promise.resolve(contextBody("shop1", "owner", ["*"], "Cửa hàng Một"));
    });
    localStorage.setItem("access_token", "token-a");

    const { client, result } = renderAccessWithClient();
    await waitFor(() => expect(result.current.tenantId).toBe("shop1"));
    expect(result.current.role).toBe("owner");
    expect(result.current.can("dashboard.view")).toBe(true);

    client.setQueryData(["admin", "products", {}], { items: [{ id: 1 }] });
    client.setQueryData(queryKeys.authMe, { data: { id: 1 } });

    let switched = false;
    await act(async () => {
      switched = await result.current.switchStore("shop2");
    });

    expect(switched).toBe(true);
    await waitFor(() => expect(result.current.tenantId).toBe("shop2"));
    expect(result.current.role).toBe("staff");
    expect(result.current.permissions).toEqual(["orders.view"]);
    expect(result.current.can("orders.view")).toBe(true);
    expect(result.current.can("dashboard.view")).toBe(false);
    expect(result.current.can("staff.manage")).toBe(false);
    expect(client.getQueryData(["admin", "products", {}])).toBeUndefined();
    expect(client.getQueryData(queryKeys.authMe)).toEqual({ data: { id: 1 } });
    expect(localStorage.getItem("tenant_id")).toBe("shop2");
  });

  it("ignores a delayed response from the previous shop after switching to the new shop", async () => {
    const delayedPreviousShop = deferred<ReturnType<typeof contextBody>>();
    let initialCalls = 0;
    getRequest.mockImplementation((url: string, config?: { headers?: Record<string, string> }) => {
      if (url !== "/admin/access-context") {
        return Promise.reject(new Error(`Unexpected request: ${url}`));
      }
      if (config?.headers?.["X-Tenant-Id"] === "shop2") {
        return Promise.resolve(contextBody("shop2", "staff", ["orders.view"], "Cửa hàng Hai"));
      }
      initialCalls += 1;
      if (initialCalls === 1) {
        return Promise.resolve(contextBody("shop1", "owner", ["*"], "Cửa hàng Một"));
      }
      return delayedPreviousShop.promise;
    });
    localStorage.setItem("access_token", "token-a");

    const { result } = renderAccess();
    await waitFor(() => expect(result.current.tenantId).toBe("shop1"));

    act(() => {
      void result.current.refresh().catch(() => undefined);
    });
    await waitFor(() => expect(initialCalls).toBe(2));

    let switched = false;
    await act(async () => {
      switched = await result.current.switchStore("shop2");
    });
    expect(switched).toBe(true);
    await waitFor(() => expect(result.current.tenantId).toBe("shop2"));

    await act(async () => {
      delayedPreviousShop.resolve(contextBody("shop1", "owner", ["*"], "Cửa hàng Một"));
      await Promise.resolve();
    });

    await waitFor(() => expect(result.current.tenantId).toBe("shop2"));
    expect(result.current.role).toBe("staff");
    expect(result.current.can("orders.view")).toBe(true);
    expect(result.current.can("dashboard.view")).toBe(false);
    expect(localStorage.getItem("tenant_id")).toBe("shop2");
  });

  it("ignores a switch response that arrives after the session token changed", async () => {
    const pendingSwitch = deferred<ReturnType<typeof contextBody>>();
    getRequest.mockImplementation((url: string, config?: { headers?: Record<string, string> }) => {
      if (url !== "/admin/access-context") {
        return Promise.reject(new Error(`Unexpected request: ${url}`));
      }
      if (config?.headers?.["X-Tenant-Id"] === "shop2") {
        return pendingSwitch.promise;
      }
      return Promise.resolve(contextBody("shop1", "owner", ["*"], "Cửa hàng Một"));
    });
    localStorage.setItem("access_token", "token-a");

    const { result } = renderAccess();
    await waitFor(() => expect(result.current.tenantId).toBe("shop1"));

    let switchPromise: Promise<boolean> | undefined;
    act(() => {
      switchPromise = result.current.switchStore("shop2");
    });
    await waitFor(() =>
      expect(getRequest).toHaveBeenCalledWith("/admin/access-context", {
        headers: { "X-Tenant-Id": "shop2" },
        timeout: 15000,
      }),
    );

    localStorage.setItem("access_token", "token-b");
    let switched = true;
    await act(async () => {
      pendingSwitch.resolve(contextBody("shop2", "staff", ["orders.view"], "Cửa hàng Hai"));
      switched = await switchPromise!;
    });

    expect(switched).toBe(false);
    expect(result.current.tenantId).toBe("shop1");
    expect(result.current.role).toBe("owner");
    expect(localStorage.getItem("tenant_id")).toBe("shop1");
  });

  it("locks overlapping switches while a switch request is pending", async () => {
    const pendingSwitch = deferred<ReturnType<typeof contextBody>>();
    getRequest.mockImplementation((url: string, config?: { headers?: Record<string, string> }) => {
      if (url !== "/admin/access-context") {
        return Promise.reject(new Error(`Unexpected request: ${url}`));
      }
      if (config?.headers?.["X-Tenant-Id"] === "shop2") {
        return pendingSwitch.promise;
      }
      return Promise.resolve(contextBody("shop1", "owner", ["*"], "Cửa hàng Một"));
    });
    localStorage.setItem("access_token", "token-a");

    const { result } = renderAccess();
    await waitFor(() => expect(result.current.tenantId).toBe("shop1"));

    let firstSwitch: Promise<boolean> | undefined;
    act(() => {
      firstSwitch = result.current.switchStore("shop2");
    });
    await waitFor(() => expect(result.current.switchingStoreId).toBe("shop2"));

    let secondResult = true;
    await act(async () => {
      secondResult = await result.current.switchStore("shop2");
    });
    expect(secondResult).toBe(false);
    expect(getRequest).toHaveBeenCalledTimes(2);

    let firstResult = false;
    await act(async () => {
      pendingSwitch.resolve(contextBody("shop2", "staff", ["orders.view"], "Cửa hàng Hai"));
      firstResult = await firstSwitch!;
    });
    expect(firstResult).toBe(true);
    await waitFor(() => expect(result.current.switchingStoreId).toBeNull());
  });

  it("rejects switching to a shop outside the known memberships without issuing a request", async () => {
    getRequest.mockResolvedValue(contextBody("shop1", "owner", ["*"], "Cửa hàng Một"));
    const { result } = renderAccess();
    await waitFor(() => expect(result.current.tenantId).toBe("shop1"));
    const callsBefore = getRequest.mock.calls.length;

    let switched = true;
    await act(async () => {
      switched = await result.current.switchStore("shop3");
    });

    expect(switched).toBe(false);
    expect(getRequest).toHaveBeenCalledTimes(callsBefore);
    expect(toast.error).toHaveBeenCalledWith("Bạn không có quyền truy cập cửa hàng này.");
  });

  it("fails closed when the authenticated body is malformed", async () => {
    getRequest.mockResolvedValue({
      data: { tenant: "shop1", role: "owner", stores: [] },
    });

    const { result } = renderAccess();

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.tenantId).toBeNull();
    expect(result.current.can("dashboard.view")).toBe(false);
  });
});
