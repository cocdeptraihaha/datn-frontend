import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import api from "@/lib/api";
import { QueryWrapper, createSuperAdminAccess } from "../../support/test-utils";
import { SuperAdminAccessProvider } from "@/components/superadmin/SuperAdminAccess";
import SecurityPage from "@/features/superadmin/security/SecurityPage";
import AnalyticsPage from "@/features/superadmin/analytics/AnalyticsPage";
import SuperAdminDashboardPage from "@/app/(app)/superadmin/page";

vi.mock("@/lib/api", () => ({
  TENANT_ID_KEY: "tenant_id",
  default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() },
}));
vi.mock("sonner", () => ({
  toast: { error: vi.fn(), success: vi.fn(), warning: vi.fn() },
}));

const renderWithAccess = (ui: React.ReactNode) =>
  render(
    <SuperAdminAccessProvider initialAccess={createSuperAdminAccess()}>
      {ui}
    </SuperAdminAccessProvider>,
    { wrapper: QueryWrapper },
  );

beforeEach(() => {
  vi.resetAllMocks();
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-21T17:30:00Z"));
  window.history.replaceState(null, "", "/");
  vi.mocked(api.get).mockResolvedValue({
    data: {
      data: [],
      meta: { current_page: 1, last_page: 1, per_page: 20, total: 0 },
    },
  });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("report date filter defaults and presets", () => {
  it("initializes security filters to VN today/tomorrow and formats login timestamps in VN time", async () => {
    vi.mocked(api.get).mockResolvedValue({
      data: {
        data: [
          {
            id: 1,
            email: "a@example.com",
            ip: "127.0.0.1",
            outcome: "success",
            created_at: "2026-12-21T17:30:00.000Z",
          },
        ],
        meta: { current_page: 1, last_page: 1, per_page: 10, total: 1 },
      },
    });
    renderWithAccess(<SecurityPage />);

    expect(await screen.findByText("22/12/2026 00:30")).toBeTruthy();
    const call = vi
      .mocked(api.get)
      .mock.calls.filter(([url]) => url === "/superadmin/security/login-attempts")
      .at(-1);
    expect(call?.[1]).toMatchObject({ params: { from: "2026-12-22", to: "2026-12-23" } });
  });

  it("keeps dashboard non-custom presets and presets the fresh custom pair in VN time", async () => {
    vi.mocked(api.get).mockResolvedValue({
      data: {
        data: {
          metrics: {},
          period: { from: "2026-11-22", to: "2026-12-22", timezone: "Asia/Ho_Chi_Minh" },
          updated_at: "2026-12-21T17:30:00.000Z",
        },
      },
    });
    renderWithAccess(<SuperAdminDashboardPage />);

    expect(await screen.findByText(/Cập nhật: 22\/12\/2026 00:30/)).toBeTruthy();
    const firstCall = vi
      .mocked(api.get)
      .mock.calls.find(([url]) => url === "/superadmin/dashboard");
    expect(firstCall?.[1]).toMatchObject({
      params: { extended: "1", from: "2026-11-22", to: "2026-12-22" },
    });

    fireEvent.change(screen.getByLabelText("Khoảng thời gian"), {
      target: { value: "custom" },
    });
    expect((screen.getByLabelText("Từ ngày") as HTMLInputElement).value).toBe("22/12/2026");
    expect((screen.getByLabelText("Đến ngày") as HTMLInputElement).value).toBe("23/12/2026");

    fireEvent.click(screen.getByRole("button", { name: "30 ngày" }));
    await waitFor(() => {
      const customCall = vi
        .mocked(api.get)
        .mock.calls.filter(([url]) => url === "/superadmin/dashboard")
        .at(-1);
      expect(customCall?.[1]).toMatchObject({
        params: { extended: "1", from: "2026-11-23", to: "2026-12-22" },
      });
    });
  });


  it("requests real all-time reports while keeping exact growth, operational status and sandbox labels", async () => {
    vi.mocked(api.get).mockResolvedValue({
      data: {
        data: {
          metrics: { total_tenants: 7, new_tenants_in_period: 7, new_tenants: 99, mrr: 20000 },
          period: { from: "2019-10-01", to: "2026-12-22", all_time: true },
          growth: [{ label: "2019", new_tenants: 4 }, { label: "2026", new_tenants: 3 }],
          growth_granularity: "year",
          alerts: [],
          saas_revenue: { environment: "sandbox", collected_net_in_period: 250000 },
        },
      },
    });
    renderWithAccess(<SuperAdminDashboardPage />);
    expect(await screen.findByText("Không có cảnh báo vận hành đang mở.")).toBeTruthy();
    const newCard = (await screen.findByText("Cửa hàng mới trong kỳ")).parentElement?.parentElement;
    expect(newCard?.textContent).toContain("7");
    expect(newCard?.textContent).not.toContain("99");
    const receipt = screen.getByText("Phí SaaS thu ròng (mô phỏng)").parentElement?.parentElement;
    expect(receipt?.textContent).toContain("250.000");
    expect(receipt?.textContent).toContain("không phải tiền thật");
    expect(screen.getByText("Số cửa hàng mới theo năm trong kỳ")).toBeTruthy();
    const alerts = screen.getByRole("region", { name: "Cảnh báo vận hành" });
    expect(alerts.compareDocumentPosition(screen.getByRole("region", { name: "Chỉ số hiện tại" })) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Khoảng thời gian"), { target: { value: "all" } });
    await waitFor(() => expect(vi.mocked(api.get).mock.calls.at(-1)?.[1]).toMatchObject({
      params: { extended: "1", all_time: "1" },
    }));
    expect(await screen.findByText(/Toàn bộ thời gian · 2019-10-01/)).toBeTruthy();
  });

  it("distinguishes absent alerts and does not guess receipts or link without permission", async () => {
    vi.mocked(api.get).mockResolvedValue({
      data: { data: { metrics: { total_tenants: 7, revenue: 999999 }, growth: [], saas_revenue: { environment: "unknown", collected_net_in_period: 999999 } } },
    });
    render(
      <SuperAdminAccessProvider initialAccess={createSuperAdminAccess({ permissions: ["platform.view"] })}>
        <SuperAdminDashboardPage />
      </SuperAdminAccessProvider>,
      { wrapper: QueryWrapper },
    );
    expect(await screen.findByText("Chưa có dữ liệu cảnh báo vận hành.")).toBeTruthy();
    expect(screen.queryByText("Không có cảnh báo vận hành đang mở.")).toBeNull();
    expect(screen.queryByRole("link", { name: /Cửa hàng đã cấp/ })).toBeNull();
    expect(screen.getByText("Không có cửa hàng mới trong kỳ.")).toBeTruthy();
    const receipt = screen.getByText("Phí SaaS thu ròng (mô phỏng)").parentElement?.parentElement;
    expect(receipt?.textContent).toContain("Chưa có dữ liệu");
    expect(receipt?.textContent).not.toContain("999.999");
  });

  it("keeps non-custom analytics presets while custom pair defaults to VN today/tomorrow", async () => {
    vi.mocked(api.get).mockResolvedValue({
      data: {
        data: {
          period: { from: "2026-11-22", to: "2026-12-22", timezone: "Asia/Ho_Chi_Minh" },
          kpis: {},
        },
      },
    });
    renderWithAccess(<AnalyticsPage />);

    await waitFor(() => {
      const calls = vi
        .mocked(api.get)
        .mock.calls.filter(([url]) => url === "/superadmin/analytics");
      expect(calls.length).toBeGreaterThan(0);
    });
    const firstCall = vi
      .mocked(api.get)
      .mock.calls.find(([url]) => url === "/superadmin/analytics");
    expect(firstCall?.[1]).toMatchObject({
      params: { from: "2026-11-22", to: "2026-12-22" },
    });

    fireEvent.change(screen.getByLabelText("Khoảng thời gian"), {
      target: { value: "custom" },
    });
    expect((screen.getByLabelText("Từ ngày") as HTMLInputElement).value).toBe("22/12/2026");
    expect((screen.getByLabelText("Đến ngày") as HTMLInputElement).value).toBe("23/12/2026");

    fireEvent.click(screen.getByRole("button", { name: "Tháng này" }));
    await waitFor(() => {
      const customCall = vi
        .mocked(api.get)
        .mock.calls.filter(([url]) => url === "/superadmin/analytics")
        .at(-1);
      expect(customCall?.[1]).toMatchObject({
        params: { from: "2026-12-01", to: "2026-12-22" },
      });
    });
    fireEvent.change(screen.getByLabelText("Khoảng thời gian"), { target: { value: "all" } });
    await waitFor(() => expect(vi.mocked(api.get).mock.calls.at(-1)?.[1]).toMatchObject({
      params: { all_time: "1" },
    }));
  });
});
