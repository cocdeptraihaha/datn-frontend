import { createElement, type ReactNode } from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import PrivacyPage from "@/app/(marketing)/privacy/page";

vi.mock("next/link", () => ({
  default: ({href, children, ...props}: {href: string; children: ReactNode; className?: string}) => createElement("a", {href, ...props}, children),
}));
afterEach(cleanup);

describe("Tenantify privacy information", () => {
  it("describes actual data categories, scope, sessions, optional services and limits", () => {
    render(<PrivacyPage />);
    expect(screen.getByRole("heading", {level:1, name:"Chính sách bảo mật"})).toBeTruthy();
    for (const heading of ["1. Thông tin được xử lý", "2. Mục đích sử dụng và phạm vi truy cập", "3. Đăng nhập, phiên làm việc và bảo vệ truy cập", "4. Thanh toán và các dịch vụ liên quan", "5. Nhật ký, lưu trữ và quản lý thông tin", "6. Hỗ trợ và phạm vi của chính sách"]) {
      expect(screen.getByRole("heading", {name:heading})).toBeTruthy();
    }
    expect(document.body.textContent).toContain("không công bố thời hạn lưu trữ cố định");
    expect(document.body.textContent).toContain("không đồng nghĩa với giao dịch tiền thật");
    expect(document.body.textContent).toContain("không phải chứng nhận tuân thủ pháp lý");
  });
  it("has accessible internal section links and routes back to login and homepage", () => {
    render(<PrivacyPage />);
    expect(screen.getByRole("link", {name:"Quay lại đăng nhập"}).getAttribute("href")).toBe("/auth/login");
    expect(screen.getByRole("link", {name:"Trang chủ Tenantify"}).getAttribute("href")).toBe("/");
    for(const link of screen.getAllByRole("link")) {
      const href=link.getAttribute("href");
      expect(href).not.toBe("#");
      if(href?.startsWith("#")) expect(document.getElementById(href.slice(1))).not.toBeNull();
    }
  });
});
