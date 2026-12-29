import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { Mock } from "vitest";
import { keepPreviousData, QueryClientProvider, useQuery } from "@tanstack/react-query";
import api from "@/lib/api";
import { fetchSitePages } from "@/page-builder/services/site-pages";
import { createTestQueryClient } from "../../support/test-utils";
import {
  adminDashboardQueryOptions,
  adminTenantReadQueryOptions,
  useAdminTenantReadQuery,
  sitePagesQueryOptions,
  useAdminInvalidate,
  useAdminListQuery,
  useAdminPrefetch,
} from "@/features/admin/queries";

vi.mock("@/lib/api", () => ({
  default: { get: vi.fn() },
}));
vi.mock("@/page-builder/services/site-pages", () => ({
  fetchSitePages: vi.fn(),
}));

const accessState = vi.hoisted(() => ({ tenantId: "tenant-test" as string | null, accessReady: true, can: (): boolean => true }));
vi.mock("@/components/admin/AdminAccessProvider", () => ({
  useAdminAccess: () => accessState,
}));

const getRequest = api.get as unknown as Mock;
const fetchSitePagesMock = fetchSitePages as unknown as Mock;

const makeWrapper = () => {
  const queryClient = createTestQueryClient();
  const Wrapper = ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  return { queryClient, Wrapper };
};

describe("admin queries", () => {
  beforeEach(() => {
    getRequest.mockReset();
    fetchSitePagesMock.mockReset();
    accessState.tenantId = "tenant-test";
    accessState.accessReady = true;
    accessState.can = () => true;
  });

  it("loads an admin list through the shared api client", async () => {
    getRequest.mockResolvedValue({ data: { data: [{ id: 1 }] } });
    const { Wrapper } = makeWrapper();

    const { result } = renderHook(() => useAdminListQuery("products"), {
      wrapper: Wrapper,
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(getRequest).toHaveBeenCalledWith("/admin/products", { params: undefined });
    expect(result.current.data).toEqual({ data: [{ id: 1 }] });
  });

  it("does not fetch a disabled admin query", () => {
    const { Wrapper } = makeWrapper();

    const { result } = renderHook(
      () => useAdminListQuery("staff", undefined, false),
      { wrapper: Wrapper },
    );

    expect(result.current.fetchStatus).toBe("idle");
    expect(getRequest).not.toHaveBeenCalled();
  });

  it("binds tenant, member scope, resource and params into the shared cache key and request", async () => {
    const params = { page: 2, per_page: 20 };
    const parse = (payload: unknown) => (payload as { data: string[] }).data;
    getRequest.mockResolvedValue({ data: { data: ["shop-a"] } });
    const options = adminTenantReadQueryOptions({
      resource: "inventory/movements", tenantId: "shop-a", memberScope: "member-a", params, parse,
    });
    expect(options.queryKey).toEqual(["admin", "inventory/movements", "shop-a", "member-a", params]);
    expect(options.enabled).toBe(true);
    const signal = new AbortController().signal;
    expect(await options.queryFn({ signal })).toEqual(["shop-a"]);
    expect(getRequest).toHaveBeenCalledWith("/admin/inventory/movements", {
      params, headers: { "X-Tenant-Id": "shop-a" }, signal,
    });
  });

  it("does not display earlier tenant or member results even with a global keepPreviousData default", async () => {
    const { Wrapper, queryClient } = makeWrapper();
    queryClient.setDefaultOptions({ queries: { retry: false, placeholderData: keepPreviousData } });
    let resolveNext!: (value: { data: { label: string } }) => void;
    getRequest.mockImplementationOnce(async () => ({ data: { label: "private A" } }))
      .mockImplementationOnce(() => new Promise((resolve) => { resolveNext = resolve; }))
      .mockResolvedValueOnce({ data: { label: "new member B" } });
    const { result, rerender } = renderHook(
      ({ tenantId, memberScope }) => useAdminTenantReadQuery({
        resource: "ai/overview", tenantId, memberScope, parse: (raw) => (raw as { label: string }).label,
      }),
      { initialProps: { tenantId: "shop-a", memberScope: "member-a" }, wrapper: Wrapper },
    );
    await waitFor(() => expect(result.current.data).toBe("private A"));
    rerender({ tenantId: "shop-b", memberScope: "member-a" });
    await waitFor(() => expect(getRequest).toHaveBeenCalledTimes(2));
    expect(result.current.data).toBeUndefined();
    expect(result.current.isPlaceholderData).toBe(false);
    act(() => resolveNext({ data: { label: "private B" } }));
    await waitFor(() => expect(result.current.data).toBe("private B"));
    rerender({ tenantId: "shop-b", memberScope: "member-b" });
    expect(result.current.data).not.toBe("private B");
    await waitFor(() => expect(result.current.data).toBe("new member B"));
  });

  it("aborts obsolete tenant requests and ignores late responses", async () => {
    let resolveOld!: (value: { data: string }) => void;
    let oldSignal: AbortSignal | undefined;
    getRequest.mockImplementationOnce((_url, config) => {
      oldSignal = config.signal;
      return new Promise((resolve) => { resolveOld = resolve; });
    }).mockResolvedValueOnce({ data: "shop-b" });
    const { Wrapper } = makeWrapper();
    const { result, rerender } = renderHook(
      ({ tenantId }) => useAdminTenantReadQuery({ resource: "inventory/movements", tenantId, parse: String }),
      { initialProps: { tenantId: "shop-a" }, wrapper: Wrapper },
    );
    await waitFor(() => expect(getRequest).toHaveBeenCalledTimes(1));
    rerender({ tenantId: "shop-b" });
    await waitFor(() => expect(result.current.data).toBe("shop-b"));
    expect(oldSignal?.aborted).toBe(true);
    act(() => resolveOld({ data: "old shop A" }));
    expect(result.current.data).toBe("shop-b");
    expect(getRequest.mock.calls[1][1].headers["X-Tenant-Id"]).toBe("shop-b");
  });

  it("fails closed on manual refetch for an absent tenant or disabled permission", async () => {
    const missing = adminTenantReadQueryOptions({ resource: "ai/overview", tenantId: null, parse: String });
    const disabled = adminTenantReadQueryOptions({ resource: "ai/overview", tenantId: "shop-a", enabled: false, parse: String });
    expect(missing.enabled).toBe(false);
    expect(disabled.enabled).toBe(false);
    await expect(missing.queryFn({ signal: new AbortController().signal })).rejects.toThrow();
    await expect(disabled.queryFn({ signal: new AbortController().signal })).rejects.toThrow();
    expect(getRequest).not.toHaveBeenCalled();
  });

  it("keys and scopes the dashboard query by the current shop", async () => {
    const options = adminDashboardQueryOptions("tenant-a");
    expect(options.queryKey).toEqual(["admin", "dashboard", "tenant-a"]);
    expect(options.enabled).toBe(true);
    expect(adminDashboardQueryOptions(null).enabled).toBe(false);

    getRequest.mockResolvedValue({ data: { data: { revenue: 0 } } });
    await adminDashboardQueryOptions("tenant-b").queryFn();

    expect(getRequest).toHaveBeenCalledWith("/admin/dashboard", {
      headers: { "X-Tenant-Id": "tenant-b" },
    });
  });

  it("scopes dashboard cache keys and request params by report filters", async () => {
    const filters = { from: "2026-11-01", to: "2026-11-30", group_by: "quarter" };
    const options = adminDashboardQueryOptions("tenant-a", filters);
    expect(options.queryKey).toEqual(["admin", "dashboard", "tenant-a", filters]);

    getRequest.mockResolvedValue({ data: { data: { kpis: {} } } });
    await options.queryFn();

    expect(getRequest).toHaveBeenCalledWith("/admin/dashboard", {
      params: filters,
      headers: { "X-Tenant-Id": "tenant-a" },
    });
  });

  it("prefetches the dashboard with the active shop and follows a shop switch", async () => {
    getRequest.mockResolvedValue({ data: { data: [] } });
    const { Wrapper } = makeWrapper();

    const { result, rerender } = renderHook(() => useAdminPrefetch(), {
      wrapper: Wrapper,
    });

    act(() => result.current("/admin"));
    await waitFor(() =>
      expect(getRequest).toHaveBeenCalledWith("/admin/dashboard", {
        headers: { "X-Tenant-Id": "tenant-test" },
      }),
    );

    accessState.tenantId = "tenant-next";
    rerender();
    act(() => result.current("/admin"));

    await waitFor(() =>
      expect(getRequest).toHaveBeenCalledWith("/admin/dashboard", {
        headers: { "X-Tenant-Id": "tenant-next" },
      }),
    );
  });

  it("invalidates an admin resource and the storefront keys on demand", async () => {
    const { Wrapper, queryClient } = makeWrapper();
    queryClient.setQueryData(["products", { page: 1 }], { data: [] });
    queryClient.setQueryData(["categories"], { data: [] });
    const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

    const { result } = renderHook(() => useAdminInvalidate(), { wrapper: Wrapper });

    act(() => result.current("products", true));

    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: ["admin", "products"],
    });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ["products"] });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ["categories"] });

    await waitFor(() => {
      expect(
        queryClient.getQueryState(["products", { page: 1 }])?.isInvalidated,
      ).toBe(true);
      expect(queryClient.getQueryState(["categories"])?.isInvalidated).toBe(true);
    });
  });

  it("does not prefetch dashboard before access is ready or without permission", () => {
    const { Wrapper } = makeWrapper();
    const { result, rerender } = renderHook(() => useAdminPrefetch(), { wrapper: Wrapper });
    accessState.accessReady = false;
    rerender();
    act(() => result.current("/admin"));
    accessState.accessReady = true;
    accessState.can = () => false;
    rerender();
    act(() => result.current("/admin"));
    expect(getRequest).not.toHaveBeenCalled();
  });

  it("prefetches site pages through the admin list key", async () => {
    fetchSitePagesMock.mockResolvedValue([
      { slug: "about", title: "Giới thiệu", draft_version: 1 },
    ]);
    const { Wrapper } = makeWrapper();

    const { result } = renderHook(
      () => useQuery({ ...sitePagesQueryOptions, enabled: true }),
      { wrapper: Wrapper },
    );

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(fetchSitePagesMock).toHaveBeenCalledTimes(1);
    expect(result.current.data).toEqual([
      { slug: "about", title: "Giới thiệu", draft_version: 1 },
    ]);
  });

  it("ignores sidebar routes without a prefetch mapping", () => {
    const { Wrapper } = makeWrapper();

    const { result } = renderHook(() => useAdminPrefetch(), { wrapper: Wrapper });

    act(() => result.current("/admin/unknown"));

    expect(getRequest).not.toHaveBeenCalled();
  });
});
