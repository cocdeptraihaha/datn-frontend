import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { QueryWrapper, createSuperAdminAccess } from "../../support/test-utils";
import { SuperAdminAccessProvider } from "@/components/superadmin/SuperAdminAccess";
import SuperAdminSidebar, { SUPERADMIN_NAVIGATION, SuperAdminMobileNavigation } from "@/components/superadmin/SuperAdminSidebar";

const navState = vi.hoisted(() => ({ pathname: "/superadmin" }));

vi.mock("next/navigation", () => ({
  usePathname: () => navState.pathname,
}));

afterEach(() => {
  cleanup();
  navState.pathname = "/superadmin";
});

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
    expect(screen.queryByRole("link", { name: "Vai trò & quyền" })).toBeNull();
    expect(screen.queryByRole("link", { name: "Tên miền" })).toBeNull();
    expect(screen.queryByRole("link", { name: "Truy cập hỗ trợ" })).toBeNull();
    expect(screen.getByRole("link", { name: "Giám sát thanh toán" })).toBeTruthy();
    expect(screen.queryByRole("link", { name: "Mẫu giao diện" })).toBeNull();
    expect(screen.queryByRole("link", { name: "Thành phần Puck" })).toBeNull();
    expect(screen.queryByRole('link', { name: 'Cờ tính năng' })).toBeNull()
    expect(screen.getByRole("link", { name: "Yêu cầu hỗ trợ" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Thông báo" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Sức khỏe hệ thống" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Tài nguyên cửa hàng" }).closest("section")?.textContent).toContain("Quản lý nền tảng");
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

  it("liên kết Tài nguyên cửa hàng tới domains khi có tenants.view", () => {
    renderSidebar(createSuperAdminAccess({ permissions: ["tenants.view"] }));
    expect(
      screen.getByRole("link", { name: "Tài nguyên cửa hàng" }).getAttribute("href"),
    ).toBe("/superadmin/resource-usage");
  });

  it("liên kết Tài nguyên cửa hàng tới resource-usage khi có operations.view", () => {
    renderSidebar(createSuperAdminAccess({ permissions: ["operations.view"] }));
    expect(
      screen.getByRole("link", { name: "Tài nguyên cửa hàng" }).getAttribute("href"),
    ).toBe("/superadmin/resource-usage");
  });
  it("shows a single Hóa đơn nền tảng item without a transactions item", () => {
    renderSidebar(createSuperAdminAccess({ role: "super_admin", permissions: ["*"] }));
    const link = screen.getByRole("link", { name: "Hóa đơn nền tảng" });
    expect(link.getAttribute("href")).toBe("/superadmin/invoices");
    expect(
      SUPERADMIN_NAVIGATION.flatMap((group) => group.items).some(
        (entry) => entry.name === "Giao dịch SaaS" || entry.name === "Hóa đơn & giao dịch",
      ),
    ).toBe(false);
  });

  it("marks Hóa đơn nền tảng active on the invoices route", () => {
    navState.pathname = "/superadmin/invoices";
    renderSidebar(createSuperAdminAccess({ role: "super_admin", permissions: ["*"] }));
    expect(screen.getByRole("link", { name: "Hóa đơn nền tảng" }).getAttribute("aria-current")).toBe("page");
    expect(screen.queryByRole("link", { name: "Giao dịch SaaS" })).toBeNull();
  });

  it("hides Hóa đơn nền tảng without billing.view permission", () => {
    renderSidebar(createSuperAdminAccess({ permissions: ["platform.view"] }));
    expect(screen.queryByRole("link", { name: "Hóa đơn & giao dịch" })).toBeNull();
    expect(screen.queryByRole("link", { name: "Hóa đơn nền tảng" })).toBeNull();
  });
});

describe("SuperAdminMobileNavigation", () => {
  let showModalDescriptor: PropertyDescriptor | undefined;
  let closeDescriptor: PropertyDescriptor | undefined;
  beforeEach(() => {
    showModalDescriptor = Object.getOwnPropertyDescriptor(HTMLDialogElement.prototype, "showModal");
    closeDescriptor = Object.getOwnPropertyDescriptor(HTMLDialogElement.prototype, "close");
    Object.defineProperty(HTMLDialogElement.prototype, "showModal", { configurable: true, value: function (this: HTMLDialogElement) {
      this.setAttribute("open", "");
    } });
    Object.defineProperty(HTMLDialogElement.prototype, "close", { configurable: true, value: function (this: HTMLDialogElement) {
      this.removeAttribute("open");
      this.dispatchEvent(new Event("close"));
    } });
  });
  afterEach(() => {
    cleanup();
    if (showModalDescriptor) Object.defineProperty(HTMLDialogElement.prototype, "showModal", showModalDescriptor);
    else Reflect.deleteProperty(HTMLDialogElement.prototype, "showModal");
    if (closeDescriptor) Object.defineProperty(HTMLDialogElement.prototype, "close", closeDescriptor);
    else Reflect.deleteProperty(HTMLDialogElement.prototype, "close");
  });

  it("opens a native modal drawer without expanding document flow; close and Escape restore scroll", () => {
    render(<SuperAdminAccessProvider initialAccess={createSuperAdminAccess({ permissions: ["*"] })}>
      <SuperAdminMobileNavigation />
      <main>Dashboard content</main>
    </SuperAdminAccessProvider>, { wrapper: QueryWrapper });
    const menu = screen.getByRole("button", { name: "Mở điều hướng" });
    const nativeDialog = document.querySelector("dialog")!;
    const previous = document.documentElement.style.overflow;
    expect(nativeDialog.open).toBe(false);
    expect(menu.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(menu);
    expect(nativeDialog.open).toBe(true);
    expect(menu.getAttribute("aria-expanded")).toBe("true");
    const dialog = screen.getByRole("dialog", { name: "Điều hướng quản trị nền tảng" });
    expect(dialog.getAttribute("aria-modal")).toBe("true");
    expect(dialog.className).toContain("fixed");
    expect(document.activeElement).toBe(within(dialog).getByRole("button", { name: "Đóng điều hướng" }));
    expect(document.documentElement.style.overflow).toBe("hidden");
    fireEvent.click(within(dialog).getByRole("button", { name: "Đóng điều hướng" }));
    expect(nativeDialog.open).toBe(false);
    expect(menu.getAttribute("aria-expanded")).toBe("false");
    expect(document.documentElement.style.overflow).toBe(previous);
    fireEvent.click(menu);
    fireEvent(nativeDialog, new Event("cancel", { bubbles: true, cancelable: true }));
    expect(nativeDialog.open).toBe(false);
    expect(menu.getAttribute("aria-expanded")).toBe("false");
  });

  it("shares permission-filtered navigation and closes after choosing a permitted link", () => {
    render(<SuperAdminAccessProvider initialAccess={createSuperAdminAccess({ permissions: ["platform.view"] })}>
      <SuperAdminMobileNavigation />
    </SuperAdminAccessProvider>, { wrapper: QueryWrapper });
    const menu = screen.getByRole("button", { name: "Mở điều hướng" });
    fireEvent.click(menu);
    const dialog = screen.getByRole("dialog", { name: "Điều hướng quản trị nền tảng" });
    expect(within(dialog).queryByRole("link", { name: "Cửa hàng (Tenants)" })).toBeNull();
    expect(within(dialog).getByRole("link", { name: "Tổng quan nền tảng" }).getAttribute("aria-current")).toBe("page");
    fireEvent.click(within(dialog).getByRole("link", { name: "Tổng quan nền tảng" }));
    expect(menu.getAttribute("aria-expanded")).toBe("false");
  });
});
