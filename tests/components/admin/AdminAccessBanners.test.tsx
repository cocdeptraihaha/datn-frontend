import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import api from "@/lib/api";
import { QueryWrapper } from "../../support/test-utils";
import { AdminAccessProvider } from "@/components/admin/AdminAccessProvider";
import AdminAccessBanners from "@/components/admin/AdminAccessBanners";

vi.mock("@/lib/api", () => ({
  TENANT_ID_KEY: "tenant_id",
  isTenantHost: () => false,
  getPlatformHost: () => "platform.localhost",
  default: { get: vi.fn() },
}));

const renderBanners = () =>
  render(
    <QueryWrapper>
      <AdminAccessProvider>
        <AdminAccessBanners />
      </AdminAccessProvider>
    </QueryWrapper>,
  );

afterEach(() => {
  cleanup();
  window.sessionStorage.clear();
});

describe("AdminAccessBanners", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("shows the suspended-shop indicator with reason and support email from access-context", async () => {
    vi.mocked(api.get).mockResolvedValue({
      data: {
        data: {
          tenant: "shop-a",
          name: "Shop A",
          domain: "shop-a.localhost",
          role: "owner",
          permissions: ["*"],
          stores: [{ id: "shop-a", name: "Shop A", domain: "shop-a.localhost", role: "owner" }],
          tenant_status: "suspended",
          suspended_at: "2026-12-16T08:00:00Z",
          suspension_reason: "Quá hạn thanh toán",
          support_email: "support@tenantify.local",
          can_write: false,
        },
      },
    });

    renderBanners();

    expect(await screen.findByText(/Cửa hàng đang tạm khóa/)).toBeTruthy();
    expect(screen.getByText(/Quá hạn thanh toán/)).toBeTruthy();
    expect(screen.getByRole("link", { name: "support@tenantify.local" }).getAttribute("href")).toBe(
      "mailto:support@tenantify.local",
    );
    expect(screen.queryByRole("button", { name: "Thoát hỗ trợ" })).toBeNull();
  });

  it("renders nothing for a normal healthy shop context", async () => {
    vi.mocked(api.get).mockResolvedValue({
      data: {
        data: {
          tenant: "shop-a",
          name: "Shop A",
          domain: "shop-a.localhost",
          role: "owner",
          permissions: ["*"],
          stores: [{ id: "shop-a", name: "Shop A", domain: "shop-a.localhost", role: "owner" }],
        },
      },
    });

    renderBanners();
    await waitFor(() => expect(vi.mocked(api.get)).toHaveBeenCalled());
    expect(screen.queryByText(/Cửa hàng đang tạm khóa/)).toBeNull();
  });
});
