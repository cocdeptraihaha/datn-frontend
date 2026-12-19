import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import api from "@/lib/api";
import { QueryWrapper, createSuperAdminAccess } from "../../support/test-utils";
import {
  SuperAdminAccessProvider,
  useSuperAdminAccess,
} from "@/components/superadmin/SuperAdminAccess";
import SuperAdminSupportAccessPage from "@/app/(app)/superadmin/support-access/page";

function SupportAccessProbe() {
  const access = useSuperAdminAccess();
  return (
    <span data-testid="support-state">
      {access.supportAccess ? `active:${access.supportAccess.id}` : "none"}
    </span>
  );
}

vi.mock("@/lib/api", () => ({
  TENANT_ID_KEY: "tenant_id",
  getRootDomain: () => "localhost",
  default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() },
}));
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams("tenant_id=shop-a"),
}));
vi.mock("sonner", () => ({
  toast: { error: vi.fn(), success: vi.fn(), warning: vi.fn() },
}));

afterEach(cleanup);

describe("SuperAdminSupportAccessPage", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(api.get).mockImplementation(async (url: string) => {
      if (url === "/superadmin/tenants") {
        return {
          data: {
            data: [
              {
                id: "shop-a",
                store_name: "Shop A",
                domains: [{ domain: "shop-a.localhost" }],
              },
            ],
          },
        };
      }
      if (url === "/superadmin/support-access") {
        return { data: { data: [], meta: { current_page: 1, last_page: 1, per_page: 20, total: 0 } } };
      }
      throw new Error(`Unexpected ${url}`);
    });
  });

  it("prefills the tenant from the URL and posts a read-only, time-limited session", async () => {
    vi.mocked(api.post).mockResolvedValue({ data: { data: {} } });

    render(
      <SuperAdminAccessProvider initialAccess={createSuperAdminAccess()}>
        <SuperAdminSupportAccessPage />
      </SuperAdminAccessProvider>,
      { wrapper: QueryWrapper },
    );

    expect(await screen.findByText(/Đang chọn sẵn cửa hàng/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Bắt đầu hỗ trợ/ }));
    const dialog = await screen.findByRole("dialog");

    expect((within(dialog).getByLabelText(/Cửa hàng/) as HTMLSelectElement).value).toBe("shop-a");
    expect((within(dialog).getByLabelText(/Chế độ/) as HTMLInputElement).value).toBe("Chỉ đọc (mặc định)");

    fireEvent.change(within(dialog).getByLabelText(/Lý do/), {
      target: { value: "Hỗ trợ kiểm tra đơn #123 theo yêu cầu merchant" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Bắt đầu hỗ trợ" }));

    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    expect(api.post).toHaveBeenCalledWith("/superadmin/support-access", {
      tenant_id: "shop-a",
      reason: "Hỗ trợ kiểm tra đơn #123 theo yêu cầu merchant",
      duration_minutes: 30,
      read_only: true,
    });
  });

  it("filters active and ended support sessions by status", async () => {
    vi.mocked(api.get).mockImplementation(async (url: string) => {
      if (url === "/superadmin/tenants") {
        return {
          data: {
            data: [
              {
                id: "shop-a",
                store_name: "Shop A",
                domains: [{ domain: "shop-a.localhost" }],
              },
            ],
          },
        };
      }
      if (url === "/superadmin/support-access") {
        return {
          data: {
            data: [
              {
                id: 42,
                tenant_id: "shop-a",
                reason: "Hỗ trợ đơn #123",
                read_only: true,
                active: true,
                created_at: "2026-12-17T09:00:00Z",
                expires_at: "2026-12-17T10:00:00Z",
              },
              {
                id: 41,
                tenant_id: "shop-a",
                reason: "Phiên cũ",
                read_only: true,
                active: false,
                created_at: "2026-12-16T09:00:00Z",
                ended_at: "2026-12-16T10:00:00Z",
              },
            ],
            meta: { current_page: 1, last_page: 1, per_page: 20, total: 2 },
          },
        };
      }
      throw new Error(`Unexpected ${url}`);
    });

    render(
      <SuperAdminAccessProvider initialAccess={createSuperAdminAccess()}>
        <SuperAdminSupportAccessPage />
      </SuperAdminAccessProvider>,
      { wrapper: QueryWrapper },
    );

    expect(await screen.findByText("Hỗ trợ đơn #123")).toBeTruthy();
    expect(screen.getByText("Phiên cũ")).toBeTruthy();

    fireEvent.change(screen.getByLabelText("Trạng thái"), {
      target: { value: "ended" },
    });

    expect(screen.queryByText("Hỗ trợ đơn #123")).toBeNull();
    expect(screen.getByText("Phiên cũ")).toBeTruthy();
  });

  it("ends a session from the list and clears the active support context", async () => {
    vi.mocked(api.get).mockImplementation(async (url: string) => {
      if (url === "/superadmin/tenants") {
        return {
          data: {
            data: [
              {
                id: "shop-a",
                store_name: "Shop A",
                domains: [{ domain: "shop-a.localhost" }],
              },
            ],
          },
        };
      }
      if (url === "/superadmin/support-access") {
        return {
          data: {
            data: [
              {
                id: 42,
                tenant_id: "shop-a",
                reason: "Hỗ trợ đơn #123",
                read_only: true,
                active: true,
                created_at: "2026-12-17T09:00:00Z",
                expires_at: "2026-12-17T10:00:00Z",
              },
            ],
            meta: { current_page: 1, last_page: 1, per_page: 20, total: 1 },
          },
        };
      }
      throw new Error(`Unexpected ${url}`);
    });
    vi.mocked(api.post).mockResolvedValue({ data: { data: {} } });

    render(
      <SuperAdminAccessProvider
        initialAccess={createSuperAdminAccess({
          supportAccess: {
            id: 42,
            tenant_id: "shop-a",
            mode: "read_only",
          },
        })}
      >
        <SupportAccessProbe />
        <SuperAdminSupportAccessPage />
      </SuperAdminAccessProvider>,
      { wrapper: QueryWrapper },
    );

    expect(await screen.findByText("Hỗ trợ đơn #123")).toBeTruthy();
    expect(screen.getByTestId("support-state").textContent).toBe("active:42");

    fireEvent.click(screen.getByRole("button", { name: "Kết thúc" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Kết thúc phiên" }));

    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith("/superadmin/support-access/42/end"),
    );
    await waitFor(() =>
      expect(screen.getByTestId("support-state").textContent).toBe("none"),
    );
  });

  it("refreshes the active support context after starting a session", async () => {
    let activeSession: Record<string, unknown> | null = null;
    vi.mocked(api.get).mockImplementation(async (url: string) => {
      if (url === "/superadmin/access-context") {
        return {
          data: {
            data: {
              role: "platform_support",
              role_label: "Hỗ trợ nền tảng",
              permissions: ["support.access", "tenants.view"],
              support_access: activeSession,
            },
          },
        };
      }
      if (url === "/superadmin/tenants") {
        return {
          data: {
            data: [
              {
                id: "shop-a",
                store_name: "Shop A",
                domains: [{ domain: "shop-a.localhost" }],
              },
            ],
          },
        };
      }
      if (url === "/superadmin/support-access") {
        return {
          data: {
            data: [],
            meta: { current_page: 1, last_page: 1, per_page: 20, total: 0 },
          },
        };
      }
      throw new Error(`Unexpected ${url}`);
    });
    vi.mocked(api.post).mockImplementation(async () => {
      activeSession = {
        id: 42,
        tenant_id: "shop-a",
        tenant_name: "Shop A",
        mode: "read_only",
        expires_at: "2026-12-17T10:00:00Z",
      };
      return { data: { data: activeSession } };
    });

    render(
      <SuperAdminAccessProvider>
        <SupportAccessProbe />
        <SuperAdminSupportAccessPage />
      </SuperAdminAccessProvider>,
      { wrapper: QueryWrapper },
    );

    expect(await screen.findByText(/Đang chọn sẵn cửa hàng/)).toBeTruthy();
    expect(screen.getByTestId("support-state").textContent).toBe("none");

    fireEvent.click(screen.getByRole("button", { name: /Bắt đầu hỗ trợ/ }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText(/Lý do/), {
      target: { value: "Theo yêu cầu merchant" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Bắt đầu hỗ trợ" }));

    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith("/superadmin/support-access", {
        tenant_id: "shop-a",
        reason: "Theo yêu cầu merchant",
        duration_minutes: 30,
        read_only: true,
      }),
    );
    await waitFor(() =>
      expect(screen.getByTestId("support-state").textContent).toBe("active:42"),
    );
  });

  it("ending another session keeps the active session and other workspace caches", async () => {
    let listGets = 0;
    vi.mocked(api.get).mockImplementation(async (url: string) => {
      if (url === "/superadmin/tenants") {
        return {
          data: {
            data: [
              {
                id: "shop-a",
                store_name: "Shop A",
                domains: [{ domain: "shop-a.localhost" }],
              },
            ],
          },
        };
      }
      if (url === "/superadmin/support-access") {
        listGets++;
        return {
          data: {
            data: [
              {
                id: 42,
                tenant_id: "shop-a",
                reason: "Phiên đang dùng",
                read_only: true,
                active: true,
                created_at: "2026-12-17T09:00:00Z",
                expires_at: "2026-12-17T10:00:00Z",
              },
              {
                id: 41,
                tenant_id: "shop-a",
                reason: "Phiên khác",
                read_only: true,
                active: true,
                created_at: "2026-12-16T09:00:00Z",
                expires_at: "2026-12-16T10:00:00Z",
              },
            ],
            meta: { current_page: 1, last_page: 1, per_page: 20, total: 2 },
          },
        };
      }
      throw new Error(`Unexpected ${url}`);
    });
    vi.mocked(api.post).mockResolvedValue({ data: { data: {} } });
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false, gcTime: 60_000 } },
    });
    client.setQueryData(
      ["superadmin", "support-access", "workspace", "42"],
      { tenant: { id: "shop-a" } },
    );
    client.setQueryData(
      ["superadmin", "support-access", "workspace", "41"],
      { tenant: { id: "shop-b" } },
    );

    render(
      <QueryClientProvider client={client}>
        <SuperAdminAccessProvider
          initialAccess={createSuperAdminAccess({
            supportAccess: {
              id: 42,
              tenant_id: "shop-a",
              mode: "read_only",
            },
          })}
        >
          <SupportAccessProbe />
          <SuperAdminSupportAccessPage />
        </SuperAdminAccessProvider>
      </QueryClientProvider>,
    );

    const otherRow = await screen.findByRole("row", { name: /Phiên khác/ });
    expect(screen.getByTestId("support-state").textContent).toBe("active:42");
    const listGetsBefore = listGets;

    fireEvent.click(within(otherRow).getByRole("button", { name: "Kết thúc" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Kết thúc phiên" }));

    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith("/superadmin/support-access/41/end"),
    );
    await waitFor(() => expect(listGets).toBeGreaterThan(listGetsBefore));
    expect(screen.getByTestId("support-state").textContent).toBe("active:42");
    expect(
      client.getQueryData(["superadmin", "support-access", "workspace", "42"]),
    ).toEqual({ tenant: { id: "shop-a" } });
    expect(
      client.getQueryData(["superadmin", "support-access", "workspace", "41"]),
    ).toBeUndefined();
  });
});
