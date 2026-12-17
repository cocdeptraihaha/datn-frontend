import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import api from "@/lib/api";
import { QueryWrapper, createSuperAdminAccess } from "@/test-utils";
import { SuperAdminAccessProvider } from "@/components/superadmin/SuperAdminAccess";
import SuperAdminDashboardPage from "./page";

vi.mock("@/lib/api", () => ({
  TENANT_ID_KEY: "tenant_id",
  default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() },
}));
vi.mock("sonner", () => ({
  toast: { error: vi.fn(), success: vi.fn(), warning: vi.fn() },
}));

const dashboardPayload = {
  metrics: {
    total_tenants: 3,
    active_tenants: 2,
    suspended_tenants: 1,
    total_users: 5,
    total_super_admins: 1,
    total_plans: 2,
    active_subscriptions: 1,
  },
  recent_tenants: [
    {
      id: "shop-a",
      status: "active",
      created_at: "2026-11-01T00:00:00Z",
      store_name: "Shop A",
      domains: [{ domain: "shop-a.localhost" }],
      users: [{ name: "Owner A", email: "a@example.com" }],
      active_subscription: { plan: { name: "Starter", price: 0 } },
    },
  ],
  plan_breakdown: [{ id: 1, name: "Starter", slug: "starter", price: 0, subscriptions_count: 1 }],
  plan_fees: { months: [{ month: "2026-11", amount: 0 }] },
};

afterEach(cleanup);

const renderPage = (access = createSuperAdminAccess()) =>
  render(
    <SuperAdminAccessProvider initialAccess={access}>
      <SuperAdminDashboardPage />
    </SuperAdminAccessProvider>,
    { wrapper: QueryWrapper },
  );

describe("SuperAdminDashboardPage", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(api.get).mockResolvedValue({ data: { data: dashboardPayload } });
  });

  it("separates shop status from subscription status and marks missing metrics as unavailable", async () => {
    renderPage();

    expect(await screen.findByText("Shop A")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Tổng quan nền tảng" })).toBeTruthy();
    expect(screen.getByRole("link", { name: /Đang hoạt động/ }).getAttribute("href")).toBe("/superadmin/tenants?status=active");
    expect(screen.getByRole("link", { name: /Tạm khóa/ }).getAttribute("href")).toBe("/superadmin/tenants?status=suspended");

    // API legacy chưa trả trial/expired/GMV/growth/alerts -> hiển thị rõ chưa có dữ liệu.
    expect(screen.getAllByText("Chưa có dữ liệu").length).toBeGreaterThanOrEqual(6);
    expect(screen.getByText(/Chưa có nguồn cảnh báo vận hành/)).toBeTruthy();
    expect(screen.getByText(/Chưa có dữ liệu tăng trưởng/)).toBeTruthy();
    expect(screen.getByText(/Dùng thử và hết hạn là trạng thái đăng ký/)).toBeTruthy();

    expect(api.get).toHaveBeenCalledWith("/superadmin/dashboard", {
      params: expect.objectContaining({ from: expect.any(String), to: expect.any(String) }),
    });
  });

  it("shows an access denied state without dashboard.view", () => {
    renderPage(createSuperAdminAccess({ permissions: [] }));
    expect(screen.getByText(/dashboard\.view/)).toBeTruthy();
    expect(api.get).not.toHaveBeenCalled();
  });
});
