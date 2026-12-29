import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AdminAccessProvider, useAdminAccess } from "@/components/admin/AdminAccessProvider";
import AdminDashboardPage from "@/app/(app)/admin/page";
import { QueryWrapper } from "../../support/test-utils";
import api from "@/lib/api";

const router = vi.hoisted(() => ({ replace: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));
vi.mock("@/lib/api", () => ({
  TENANT_ID_KEY: "tenant_id",
  isTenantHost: () => false,
  default: { get: vi.fn() },
}));
vi.mock("sonner", () => ({ toast: { error: vi.fn() } }));
vi.mock("next/dynamic", () => ({ default: () => () => <div /> }));

const stores = [
  { id: "shop-a", name: "Shop A", domain: "shop-a.localhost", role: "owner" },
  { id: "shop-b", name: "Shop B", domain: "shop-b.localhost", role: "staff" },
];

const context = (id: string, role: string, permissions: string[]) => ({
  data: { data: { tenant: id, name: id, domain: `${id}.localhost`, role, permissions,
    stores: stores.map((store) => store.id === id ? { ...store, role } : store),
  } },
});

const deferred = <T,>() => {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => { resolve = done; });
  return { promise, resolve };
};

const mockDashboard = () => vi.mocked(api.get).mockResolvedValue({ data: null });
const dashboardCalls = () => vi.mocked(api.get).mock.calls.filter(([url]) => url === "/admin/dashboard");

function SwitchControl() {
  const { switchStore, refresh } = useAdminAccess();
  return <><button onClick={() => void switchStore("shop-b")}>Switch test shop</button><button onClick={() => void refresh()}>Refresh test access</button></>;
}

function renderLanding(withSwitch = false) {
  return render(
    <QueryWrapper>
      <AdminAccessProvider>
        {withSwitch && <SwitchControl />}
        <AdminDashboardPage />
      </AdminAccessProvider>
    </QueryWrapper>,
  );
}

beforeEach(() => {
  vi.resetAllMocks();
  localStorage.clear();
  mockDashboard();
});
afterEach(cleanup);

describe("merchant admin landing", () => {
  it.each([["owner", ["*"]], ["staff", ["dashboard.view"]]] as const)(
    "waits for access before loading an allowed dashboard for %s",
    async (role, permissions) => {
      const pending = deferred<ReturnType<typeof context>>();
      vi.mocked(api.get).mockReturnValueOnce(pending.promise);
      renderLanding();
      expect(screen.getByRole("status")).toBeTruthy();
      expect(dashboardCalls()).toHaveLength(0);
      expect(router.replace).not.toHaveBeenCalled();
      await act(async () => pending.resolve(context("shop-a", role, [...permissions])));
      await screen.findByRole("heading", { name: "Tổng quan cửa hàng" });
      await waitFor(() => expect(dashboardCalls()).toHaveLength(1));
      expect(router.replace).not.toHaveBeenCalled();
    },
  );

  it.each([
    [["orders.view", "inventory.view"], "/admin/orders"],
    [["inventory.view"], "/admin/inventory"],
  ] as const)("lands on first permitted business route", async (permissions, href) => {
    vi.mocked(api.get).mockResolvedValueOnce(context("shop-b", "staff", [...permissions]));
    renderLanding();
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith(href));
    expect(screen.queryByRole("heading", { name: "Tổng quan cửa hàng" })).toBeNull();
    expect(dashboardCalls()).toHaveLength(0);
  });

  it("does not land on owner-only or public settings without business permission", async () => {
    // Staff-only memberships ensure an unrelated owner-of-another-shop menu is not eligible.
    const response = context("shop-b", "staff", ["payments.manage"]);
    response.data.data.stores = response.data.data.stores.map((store) => ({ ...store, role: "staff" }));
    vi.mocked(api.get).mockResolvedValueOnce(response);
    renderLanding();
    expect(await screen.findByRole("heading", { name: /chưa được cấp quyền/ })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Xem thông báo nền tảng" }).getAttribute("href")).toBe("/admin/announcements");
    expect(router.replace).not.toHaveBeenCalled();
    expect(dashboardCalls()).toHaveLength(0);
  });

  it("shows retry after access failure without issuing dashboard request", async () => {
    vi.mocked(api.get).mockRejectedValueOnce(new Error("network"));
    renderLanding();
    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(dashboardCalls()).toHaveLength(0);
    expect(router.replace).not.toHaveBeenCalled();
    vi.mocked(api.get).mockResolvedValueOnce(context("shop-b", "staff", ["orders.view"]));
    fireEvent.click(screen.getByRole("button", { name: "Thử lại" }));
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/admin/orders"));
    expect(dashboardCalls()).toHaveLength(0);
  });

  it("does not reuse cached dashboard after a permission refresh fails", async () => {
    vi.mocked(api.get).mockResolvedValueOnce(context("shop-a", "owner", ["*"]));
    renderLanding(true);
    await screen.findByRole("heading", { name: "Tổng quan cửa hàng" });
    await waitFor(() => expect(dashboardCalls()).toHaveLength(1));
    vi.mocked(api.get).mockRejectedValueOnce(new Error("network"));
    fireEvent.click(screen.getByRole("button", { name: "Refresh test access" }));
    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(screen.queryByRole("heading", { name: "Tổng quan cửa hàng" })).toBeNull();
    expect(dashboardCalls()).toHaveLength(1);
    expect(router.replace).not.toHaveBeenCalled();
  });

  it("removes the old owner's dashboard during a switch to a staff-only shop", async () => {
    vi.mocked(api.get).mockResolvedValueOnce(context("shop-a", "owner", ["*"]));
    renderLanding(true);
    await screen.findByRole("heading", { name: "Tổng quan cửa hàng" });
    await waitFor(() => expect(dashboardCalls()).toHaveLength(1));
    const pending = deferred<ReturnType<typeof context>>();
    vi.mocked(api.get).mockReturnValueOnce(pending.promise);
    fireEvent.click(screen.getByRole("button", { name: "Switch test shop" }));
    expect(screen.queryByRole("heading", { name: "Tổng quan cửa hàng" })).toBeNull();
    expect(dashboardCalls()).toHaveLength(1);
    expect(router.replace).not.toHaveBeenCalled();
    await act(async () => pending.resolve(context("shop-b", "staff", ["orders.view"])));
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/admin/orders"));
    expect(screen.queryByRole("heading", { name: "Tổng quan cửa hàng" })).toBeNull();
    expect(dashboardCalls()).toHaveLength(1);
  });
});
