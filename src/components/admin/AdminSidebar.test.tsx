import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AdminAccessProvider } from "@/components/admin/AdminAccessProvider";
import AdminSidebar from "@/components/admin/AdminSidebar";

const { apiGet } = vi.hoisted(() => ({ apiGet: vi.fn() }));

vi.mock("@/lib/api", () => ({
  default: { get: apiGet },
}));

vi.mock("next/navigation", () => ({
  usePathname: () => "/admin",
}));

describe("AdminSidebar role access", () => {
  beforeEach(() => apiGet.mockReset());
  afterEach(() => cleanup());

  it("shows assigned staff sections and hides manager-only navigation", async () => {
    apiGet.mockImplementation((path: string) => {
      if (path === "/auth/me") {
        return Promise.resolve({ data: { user: { tenants: [{ id: "shop-a", pivot: { role: "staff" } }] } } });
      }
      return Promise.resolve({ data: { tenant: "shop-a" } });
    });

    render(<AdminAccessProvider><AdminSidebar /></AdminAccessProvider>);

    await waitFor(() => expect(screen.getByText("Đơn hàng")).toBeTruthy());
    expect(screen.getByText("Sản phẩm & Biến thể")).toBeTruthy();
    expect(screen.queryByText("Nhân viên")).toBeNull();
    expect(screen.queryByText("Tổng quan")).toBeNull();
  });

  it("shows staff management navigation to an owner", async () => {
    apiGet.mockImplementation((path: string) => {
      if (path === "/auth/me") {
        return Promise.resolve({ data: { user: { tenants: [{ id: "shop-a", pivot: { role: "owner" } }] } } });
      }
      return Promise.resolve({ data: { tenant: "shop-a" } });
    });

    render(<AdminAccessProvider><AdminSidebar /></AdminAccessProvider>);

    await waitFor(() => expect(screen.getByText("Nhân viên")).toBeTruthy());
  });
});
