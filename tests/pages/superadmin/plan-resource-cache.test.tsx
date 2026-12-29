import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";
import api from "@/lib/api";
import { createSuperAdminAccess } from "../../support/test-utils";
import { SuperAdminAccessProvider } from "@/components/superadmin/SuperAdminAccess";
import SuperAdminPlansPage from "@/app/(app)/superadmin/plans/page";
import ResourceUsagePage from "@/features/superadmin/resource-usage/ResourceUsagePage";
import { queryKeys } from "@/lib/query-keys";

vi.mock("@/lib/api", () => ({
  TENANT_ID_KEY: "tenant_id",
  default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() },
}));
vi.mock("sonner", () => ({
  toast: { error: vi.fn(), success: vi.fn(), warning: vi.fn() },
}));

const plan = {
  id: 1,
  name: "Starter",
  slug: "starter",
  price: 0,
  interval: "month",
  trial_days: 14,
  limits: { max_products: 5, max_storage_mb: 100, max_staff: 3 },
  features: [],
  is_active: true,
  subscriptions_count: 2,
};

const resourceRow = (limit: number) => ({
  tenant: { id: "shop-a", name: "Shop A", status: "active" },
  report: {
    active: true,
    plan_limits: { products: limit, staff: 3, storage_mb: 100 },
    limits: { products: limit, staff: 3, storage_mb: 100 },
    overrides: {},
    usage: { products: 2, staff: 1, storage_mb: 50 },
    remaining: { products: Math.max(0, limit - 2), staff: 2, storage_mb: 50 },
    exceeded: [],
  },
});

const resourcesPayload = (limit: number) => ({
  generated_at: limit === 20 ? "2026-12-26T11:00:00Z" : "2026-12-26T10:00:00Z",
  tenants: [resourceRow(limit)],
  meta: { current_page: 1, last_page: 1, per_page: 10, total: 1 },
  domains: [],
});

const renderWithClient = (client: QueryClient, node: React.ReactNode) =>
  render(
    <QueryClientProvider client={client}>
      <SuperAdminAccessProvider initialAccess={createSuperAdminAccess()}>
        {node}
      </SuperAdminAccessProvider>
    </QueryClientProvider>,
  );
const editPlanProductsLimit = async (nextLimit: string) => {
  await screen.findByText("Starter");
  fireEvent.click(screen.getByRole("button", { name: /Chỉnh sửa gói/ }));
  const dialog = await screen.findByRole("dialog");
  fireEvent.change(within(dialog).getByLabelText("Sản phẩm tối đa"), {
    target: { value: nextLimit },
  });
  fireEvent.click(within(dialog).getByRole("button", { name: "Cập nhật gói" }));
  await waitFor(() => expect(api.put).toHaveBeenCalledTimes(1));
};

afterEach(cleanup);

describe("superadmin plan edit resource cache invalidation", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(api.get).mockImplementation(async (url: string) => {
      if (url === "/superadmin/plans") return { data: { data: [plan] } } as never;
      if (url === "/superadmin/resources") {
        return { data: { data: resourcesPayload(20) } } as never;
      }
      throw new Error(`Unexpected GET ${url}`);
    });
    vi.mocked(api.put).mockResolvedValue({ data: { data: { ...plan } } });
  });
  it("invalidates the non-extended plan cache after creating a new plan", async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
    const createTenantPlanKey = queryKeys.superadminList("plans");
    client.setQueryData(createTenantPlanKey, { data: [plan] });
    vi.mocked(api.post).mockResolvedValue({ data: { data: { ...plan, id: 2 } } });
    renderWithClient(client, <SuperAdminPlansPage />);
    await screen.findByText("Starter");
    fireEvent.click(screen.getByRole("button", { name: /Tạo Gói Mới/ }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText("Tên gói cước *"), { target: { value: "New Plan" } });
    fireEvent.change(within(dialog).getByLabelText("Giá (VNĐ) *"), { target: { value: "123000" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Tạo gói cước" }));
    await waitFor(() => expect(client.getQueryState(createTenantPlanKey)?.isInvalidated).toBe(true));
  });

  it("invalidates every resources query variant after saving a plan without touching unrelated caches", async () => {
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false, gcTime: Infinity } },
    });
    const variantKeys = [
      ["superadmin", "resources", { page: 1, per_page: 10 }],
      ["superadmin", "resources", { page: 2, per_page: 10, search: "nom", status: "over" }],
      ["superadmin", "resources", {}],
    ];
    for (const key of variantKeys) client.setQueryData(key, resourcesPayload(5));
    client.setQueryData(queryKeys.superadminList("tenants", { page: 1 }), { data: [] });
    client.setQueryData(["admin", "products", {}], { data: [] });

    renderWithClient(client, <SuperAdminPlansPage />);
    await editPlanProductsLimit("20");

    await waitFor(() => {
      for (const key of variantKeys) {
        expect(client.getQueryState(key)?.isInvalidated).toBe(true);
      }
    });
    expect(client.getQueryState(queryKeys.superadminList("tenants", { page: 1 }))?.isInvalidated).toBe(false);
    expect(client.getQueryState(["admin", "products", {}])?.isInvalidated).toBe(false);
  });
  it("refetches resources on navigation without reload even with a warm unexpired cache", async () => {
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false, gcTime: Infinity, staleTime: Infinity } },
    });
    const resourceKey = ["superadmin", "resources", { page: 1, per_page: 10 }];
    client.setQueryData(resourceKey, resourcesPayload(5));

    function PageSwitch() {
      const [view, setView] = useState<"plans" | "resources">("plans");
      return (
        <>
          <button type="button" onClick={() => setView("resources")}>
            Mở tài nguyên
          </button>
          {view === "plans" ? <SuperAdminPlansPage /> : <ResourceUsagePage />}
        </>
      );
    }

    renderWithClient(client, <PageSwitch />);
    await editPlanProductsLimit("20");
    expect(
      vi.mocked(api.get).mock.calls.some(([url]) => url === "/superadmin/resources"),
    ).toBe(false);

    fireEvent.click(screen.getByRole("button", { name: "Mở tài nguyên" }));

    await waitFor(() =>
      expect(
        vi.mocked(api.get).mock.calls.some(
          ([url, config]) =>
            url === "/superadmin/resources" &&
            JSON.stringify(config?.params) === JSON.stringify({ page: 1, per_page: 10 }),
        ),
      ).toBe(true),
    );
    expect(await screen.findByText("2 / 20")).toBeTruthy();
    expect(client.getQueryState(resourceKey)?.isInvalidated).toBe(false);
  });
});