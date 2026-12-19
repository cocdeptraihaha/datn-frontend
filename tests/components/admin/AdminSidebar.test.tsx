import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AdminAccessProvider } from "@/components/admin/AdminAccessProvider";
import AdminSidebar from "@/components/admin/AdminSidebar";
import { QueryWrapper } from "../../support/test-utils";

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

  it("shows assigned staff sections including the page designer", async () => {
    apiGet.mockImplementation((path?: string) => {
      if (!path || path === "/admin/access-context") {
        return Promise.resolve({
          data: {
            data: {
              tenant: "shop-a",
              role: "staff",
              permissions: [
                "categories.view",
                "attributes.view",
                "products.view",
                "reviews.view",
                "orders.view",
                "media.view",
                "site_pages.manage",
              ],
            },
          },
        });
      }
      return Promise.reject(new Error(`Unexpected request: ${path}`));
    });

    const { container } = render(<AdminAccessProvider><AdminSidebar /></AdminAccessProvider>, { wrapper: QueryWrapper });
    const aside = container.querySelector("aside");
    expect(aside?.className).toContain("bg-[var(--app-sidebar)]");
    expect(aside?.className).toContain("text-[var(--app-sidebar-foreground)]");
    expect(aside?.className).not.toContain("app-chrome-dark");

    await waitFor(() => expect(screen.queryByText("Tổng quan")).toBeNull());
    expect(screen.getByText("Đơn hàng")).toBeTruthy();
    expect(screen.getByText("Sản phẩm & Biến thể")).toBeTruthy();
    expect(screen.getByText("Thiết kế trang")).toBeTruthy();
    expect(screen.getByText("Thông báo nền tảng")).toBeTruthy();
    expect(screen.queryByText("Nhân viên")).toBeNull();
    expect(screen.queryByText("Tổng quan")).toBeNull();

    const hardcoded = /(?:^|\s)(?:bg|text|border|ring)-(?:white|black|slate|gray|emerald|rose|amber)\b/;
    for (const element of container.querySelectorAll("[class]")) {
      expect(element.getAttribute("class"), element.outerHTML).not.toMatch(hardcoded);
    }
  });

  it("shows staff management navigation to an owner", async () => {
    apiGet.mockResolvedValue({
      data: { data: { tenant: "shop-a", role: "owner", permissions: ["*"] } },
    });

    render(<AdminAccessProvider><AdminSidebar /></AdminAccessProvider>, { wrapper: QueryWrapper });

    await waitFor(() => expect(screen.getByText("Gói cước & thanh toán")).toBeTruthy());
    expect(screen.getByText("Nhân viên")).toBeTruthy();
    expect(screen.getByText("Thiết kế trang")).toBeTruthy();
    expect(screen.getByText("Thanh toán")).toBeTruthy();
  });

  it("hides all permission-gated sections from a staff account with no assigned permissions", async () => {
    apiGet.mockResolvedValue({
      data: { data: { tenant: "shop-a", role: "staff", permissions: [] } },
    });

    render(<AdminAccessProvider><AdminSidebar /></AdminAccessProvider>, { wrapper: QueryWrapper });

    await waitFor(() => expect(screen.queryByText("Đơn hàng")).toBeNull());
    expect(screen.getByText("Thông báo nền tảng")).toBeTruthy();
    expect(screen.queryByText("Tổng quan")).toBeNull();
    expect(screen.queryByText("Sản phẩm & Biến thể")).toBeNull();
    expect(screen.queryByText("Nhân viên")).toBeNull();
    expect(screen.queryByText("Gói cước & thanh toán")).toBeNull();
  });

  it("keeps owner-only sections hidden from staff even with wildcard permissions", async () => {
    apiGet.mockResolvedValue({
      data: { data: { tenant: "shop-a", role: "staff", permissions: ["*"] } },
    });

    render(<AdminAccessProvider><AdminSidebar /></AdminAccessProvider>, { wrapper: QueryWrapper });

    await waitFor(() => expect(screen.getByText("Nhân viên")).toBeTruthy());
    expect(screen.queryByText("Gói cước & thanh toán")).toBeNull();
    expect(screen.queryByText("Thanh toán")).toBeNull();
    expect(screen.queryByText("Quản lý cửa hàng")).toBeNull();
  });
});
