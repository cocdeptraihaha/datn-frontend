import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { QueryWrapper, createSuperAdminAccess } from "../../support/test-utils";
import { SuperAdminAccessProvider } from "@/components/superadmin/SuperAdminAccess";
import SuperAdminSidebar from "@/components/superadmin/SuperAdminSidebar";

vi.mock("next/navigation", () => ({
  usePathname: () => "/superadmin",
}));

afterEach(cleanup);

const renderSidebar = (access = createSuperAdminAccess()) =>
  render(
    <SuperAdminAccessProvider initialAccess={access}>
      <SuperAdminSidebar />
    </SuperAdminAccessProvider>,
    { wrapper: QueryWrapper },
  );

describe("SuperAdminSidebar", () => {
  it("renders the full Vietnamese navigation grouped by area and marks the active route", () => {
    renderSidebar(createSuperAdminAccess({ role: "super_admin", permissions: ["*"] }));

    expect(screen.getByRole("link", { name: "Tổng quan nền tảng" }).getAttribute("aria-current")).toBe("page");
    expect(screen.getByRole("link", { name: "Cửa hàng (Tenants)" }).getAttribute("href")).toBe("/superadmin/tenants");
    expect(screen.queryByRole("link", { name: "Ứng dụng" })).toBeNull();
    expect(screen.getByRole("link", { name: "Tài khoản" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Vai trò & quyền" })).toBeTruthy();
    expect(screen.queryByRole("link", { name: "Tên miền" })).toBeNull();
    expect(screen.queryByRole("link", { name: "Truy cập hỗ trợ" })).toBeNull();
    expect(screen.getByRole("link", { name: "Giám sát thanh toán" })).toBeTruthy();
    expect(screen.queryByRole("link", { name: "Mẫu giao diện" })).toBeNull();
    expect(screen.queryByRole("link", { name: "Thành phần Puck" })).toBeNull();
    expect(screen.queryByRole('link', { name: 'Cờ tính năng' })).toBeNull()
    expect(screen.getByRole("link", { name: "Yêu cầu hỗ trợ" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Thông báo" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Sức khỏe hệ thống" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Tài nguyên & hạn mức" }).closest("section")?.textContent).toContain("Quản lý nền tảng");
    expect(screen.queryByRole("link", { name: "Nhật ký kiểm toán" })).toBeNull();
    expect(screen.getByRole("link", { name: "Bảo mật" })).toBeTruthy();
    expect(screen.queryByRole("link", { name: "Sao lưu & khôi phục" })).toBeNull();
    expect(screen.getByRole("link", { name: "Cài đặt nền tảng" })).toBeTruthy();
  });

  it("filters modules by view permission", () => {
    renderSidebar(createSuperAdminAccess({ permissions: ["platform.view"] }));

    expect(screen.getByRole("link", { name: "Tổng quan nền tảng" })).toBeTruthy();
    expect(screen.queryByRole("link", { name: "Cửa hàng (Tenants)" })).toBeNull();
    expect(screen.queryByRole("link", { name: "Ứng dụng" })).toBeNull();
    expect(screen.queryByRole("link", { name: "Giám sát thanh toán" })).toBeNull();
    expect(screen.queryByRole("link", { name: "Cài đặt nền tảng" })).toBeNull();
  });

  it("liên kết Tài nguyên & hạn mức tới domains khi có tenants.view", () => {
    renderSidebar(createSuperAdminAccess({ permissions: ["tenants.view"] }));
    expect(
      screen.getByRole("link", { name: "Tài nguyên & hạn mức" }).getAttribute("href"),
    ).toBe("/superadmin/resource-usage/domains");
  });

  it("liên kết Tài nguyên & hạn mức tới resource-usage khi có operations.view", () => {
    renderSidebar(createSuperAdminAccess({ permissions: ["operations.view"] }));
    expect(
      screen.getByRole("link", { name: "Tài nguyên & hạn mức" }).getAttribute("href"),
    ).toBe("/superadmin/resource-usage");
  });
});
