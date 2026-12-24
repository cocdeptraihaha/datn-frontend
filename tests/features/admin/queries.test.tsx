import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { Mock } from "vitest";
import { QueryClientProvider, useQuery } from "@tanstack/react-query";
import api from "@/lib/api";
import { fetchSitePages } from "@/page-builder/services/site-pages";
import { createTestQueryClient } from "../../support/test-utils";
import {
  adminDashboardQueryOptions,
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

const accessState = vi.hoisted(() => ({ tenantId: "tenant-test" as string | null }));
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
