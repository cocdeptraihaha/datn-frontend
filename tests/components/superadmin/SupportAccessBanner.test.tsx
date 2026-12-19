import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import api from "@/lib/api";
import { createSuperAdminAccess, createTestQueryClient } from "../../support/test-utils";
import {
  SuperAdminAccessProvider,
  useSuperAdminAccess,
} from "@/components/superadmin/SuperAdminAccess";
import SupportAccessBanner from "@/components/superadmin/SupportAccessBanner";

vi.mock("@/lib/api", async () =>
  (await import("../../support/test-mocks")).createApiMockModule(["get", "post"]),
);
vi.mock("sonner", async () =>
  (await import("../../support/test-mocks")).createSonnerMockModule(["success", "error"]),
);

function SupportAccessProbe() {
  const access = useSuperAdminAccess();
  return (
    <span data-testid="support-state">
      {access.supportAccess ? `active:${access.supportAccess.id}` : "none"}
    </span>
  );
}

const supportAccess = {
  id: 42,
  tenant_id: "shop-a",
  tenant_name: "Shop A",
  mode: "read_only",
  reason: "Hỗ trợ kiểm tra đơn",
  expires_at: "2026-12-31T00:00:00Z",
};

const renderBanner = (client = createTestQueryClient()) => {
  const access = createSuperAdminAccess({ supportAccess });
  client.setQueryData(
    ["superadmin", "support-access", "workspace", "42"],
    { tenant: { id: "shop-a" } },
  );
  render(
    <QueryClientProvider client={client}>
      <SuperAdminAccessProvider initialAccess={access}>
        <SupportAccessBanner />
        <SupportAccessProbe />
      </SuperAdminAccessProvider>
    </QueryClientProvider>,
  );
  return client;
};

afterEach(cleanup);

describe("SupportAccessBanner exit", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("ends the session and clears support context and cached workspace data", async () => {
    vi.mocked(api.post).mockResolvedValue({ data: { data: {} } });
    const client = renderBanner();

    expect(screen.getByText(/Đang truy cập hỗ trợ dưới danh nghĩa/)).toBeTruthy();
    expect(screen.getByTestId("support-state").textContent).toBe("active:42");

    fireEvent.click(screen.getByRole("button", { name: /Thoát hỗ trợ/ }));

    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith("/superadmin/support-access/42/end"),
    );
    await waitFor(() =>
      expect(screen.getByTestId("support-state").textContent).toBe("none"),
    );
    expect(screen.queryByText(/Đang truy cập hỗ trợ/)).toBeNull();
    expect(
      client.getQueryData(["superadmin", "support-access", "workspace", "42"]),
    ).toBeUndefined();
  });

  it("keeps the support context when the end request fails", async () => {
    vi.mocked(api.post).mockRejectedValue({
      response: { data: { message: "Không thể thoát phiên." } },
    });
    renderBanner();

    fireEvent.click(screen.getByRole("button", { name: /Thoát hỗ trợ/ }));

    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    expect(screen.getByTestId("support-state").textContent).toBe("active:42");
    expect(screen.getByText(/Đang truy cập hỗ trợ dưới danh nghĩa/)).toBeTruthy();
  });

  it("ignores a stale access-context response for the ended session", async () => {
    let accessCalls = 0;
    vi.mocked(api.get).mockImplementation(async (url: string) => {
      if (url === "/superadmin/access-context") {
        accessCalls++;
        return {
          data: {
            data: {
              role: "platform_admin",
              role_label: "Quản trị viên nền tảng",
              permissions: ["support.access"],
              support_access: supportAccess,
            },
          },
        };
      }
      throw new Error(`Unexpected GET ${url}`);
    });
    vi.mocked(api.post).mockResolvedValue({ data: { data: {} } });

    render(
      <QueryClientProvider client={createTestQueryClient()}>
        <SuperAdminAccessProvider>
          <SupportAccessBanner />
          <SupportAccessProbe />
        </SuperAdminAccessProvider>
      </QueryClientProvider>,
    );

    expect(await screen.findByText(/Đang truy cập hỗ trợ dưới danh nghĩa/)).toBeTruthy();
    expect(screen.getByTestId("support-state").textContent).toBe("active:42");

    fireEvent.click(screen.getByRole("button", { name: /Thoát hỗ trợ/ }));

    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith("/superadmin/support-access/42/end"),
    );
    await waitFor(() => expect(accessCalls).toBeGreaterThanOrEqual(2));
    expect(screen.getByTestId("support-state").textContent).toBe("none");
    expect(screen.queryByText(/Đang truy cập hỗ trợ/)).toBeNull();
  });
});
