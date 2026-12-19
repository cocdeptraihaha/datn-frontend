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
    expect(screen.getByRole("link", { name: "Ứng dụng" }).getAttribute("href")).toBe("/superadmin/apps");
    expect(screen.getByRole("link", { name: "Tài khoản" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Vai trò & quyền" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Tên miền" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Truy cập hỗ trợ" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Giám sát thanh toán" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Mẫu giao diện" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Thành phần Puck" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Cờ tính năng" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Yêu cầu hỗ trợ" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Thông báo" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Sức khỏe hệ thống" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Tài nguyên & hạn mức" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Nhật ký kiểm toán" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Bảo mật" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Sao lưu & khôi phục" })).toBeTruthy();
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

  it("shows the Apps module only to the super_admin role", () => {
    renderSidebar(createSuperAdminAccess({ role: "platform_admin" }));

    expect(screen.getByRole("link", { name: "Tài khoản" })).toBeTruthy();
    expect(screen.queryByRole("link", { name: "Ứng dụng" })).toBeNull();
  });
});
