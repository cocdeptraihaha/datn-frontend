import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import api from "@/lib/api";
import { QueryWrapper, createSuperAdminAccess } from "../../support/test-utils";
import { SuperAdminAccessProvider } from "@/components/superadmin/SuperAdminAccess";
import AuditLogsList from "@/features/superadmin/audit-logs/AuditLogsList";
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

const lastAuditCall = () =>
  vi
    .mocked(api.get)
    .mock.calls.filter(([url]) => url === "/superadmin/audit-logs")
    .at(-1)?.[1] as { params?: Record<string, unknown> } | undefined;

describe("report date filter defaults and presets", () => {
  it("initializes fresh audit filter pairs to VN today and tomorrow, then applies presets", async () => {
    renderWithAccess(
      <AuditLogsList initialTargetId="" initialTargetType="" />,
    );

    await waitFor(() => {
      expect(vi.mocked(api.get).mock.calls.some(([url]) => url === "/superadmin/audit-logs")).toBe(true);
    });
    expect(lastAuditCall()?.params).toMatchObject({
      from: "2026-12-22",
      to: "2026-12-23",
    });

    fireEvent.click(screen.getByRole("button", { name: "Hôm nay" }));
    await waitFor(() =>
      expect(lastAuditCall()?.params).toMatchObject({ from: "2026-12-22", to: "2026-12-22" }),
    );

    fireEvent.click(screen.getByRole("button", { name: "Hôm qua" }));
    await waitFor(() =>
      expect(lastAuditCall()?.params).toMatchObject({ from: "2026-12-21", to: "2026-12-21" }),
    );

    fireEvent.click(screen.getByRole("button", { name: "7 ngày" }));
    await waitFor(() =>
      expect(lastAuditCall()?.params).toMatchObject({ from: "2026-12-16", to: "2026-12-22" }),
    );
  });

  it("never overwrites explicit URL dates on mount", async () => {
    window.history.replaceState(null, "", "/superadmin/audit-logs?from=2026-12-01&to=2026-12-05");
    renderWithAccess(<AuditLogsList initialTargetId="" initialTargetType="" />);

    await waitFor(() => {
      expect(vi.mocked(api.get).mock.calls.some(([url]) => url === "/superadmin/audit-logs")).toBe(true);
    });
    expect(lastAuditCall()?.params).toMatchObject({ from: "2026-12-01", to: "2026-12-05" });
    expect((screen.getByLabelText("Từ ngày") as HTMLInputElement).value).toBe("01/12/2026");
    expect((screen.getByLabelText("Đến ngày") as HTMLInputElement).value).toBe("05/12/2026");
  });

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
  });
});
