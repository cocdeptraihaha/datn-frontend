import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import StoreHeader from "./StoreHeader";

const { pushMock, openLoginMock } = vi.hoisted(() => ({
  pushMock: vi.fn(),
  openLoginMock: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useParams: () => ({ store: "nep-nha" }),
  useRouter: () => ({ push: pushMock }),
}));

vi.mock("@/lib/queries", () => ({
  useTenantInfoQuery: () => ({ data: undefined }),
}));

vi.mock("./CustomerAuthProvider", () => ({
  useCustomerAuth: () => ({ account: null }),
}));

vi.mock("./CustomerLoginProvider", () => ({
  useCustomerLogin: () => ({ openLogin: openLoginMock }),
}));

vi.mock("./HeaderSearch", () => ({ default: () => null }));
vi.mock("./StorefrontBanners", () => ({ default: () => null }));
vi.mock("./StorefrontSuspensionBanner", () => ({ default: () => null }));
vi.mock("./StorefrontThemeProvider", () => ({
  useStorefrontTheme: () => ({ theme: null, banners: [] }),
}));

afterEach(() => {
  cleanup();
});

describe("StoreHeader", () => {
  it("does not link to the merchant admin from the desktop header", () => {
    render(<StoreHeader tenantName="Nếp Nhà" />);

    expect(screen.queryByRole("link", { name: /Quản trị Shop/ })).toBeNull();
    expect(screen.queryByRole("link", { name: /Quản trị/ })).toBeNull();
    expect(screen.getByRole("link", { name: /Nếp Nhà/ }).getAttribute("href")).toBe("/");
  });

  it("keeps the customer login action for signed-out shoppers", () => {
    render(<StoreHeader tenantName="Nếp Nhà" />);

    fireEvent.click(screen.getByRole("button", { name: "Đăng nhập" }));

    expect(openLoginMock).toHaveBeenCalledTimes(1);
    expect(pushMock).not.toHaveBeenCalled();
  });

  it("does not link to the merchant admin from the mobile menu", () => {
    render(<StoreHeader tenantName="Nếp Nhà" />);

    fireEvent.click(screen.getByRole("button", { name: "Mở menu" }));

    expect(screen.getAllByRole("button", { name: "Đăng nhập" })).toHaveLength(2);
    expect(screen.queryByRole("link", { name: /Quản trị Shop/ })).toBeNull();
  });

  it("uses solid paired primary hover styles and foreground icons", () => {
    render(<StoreHeader tenantName="Nếp Nhà" />);

    const login = screen.getByRole("button", { name: "Đăng nhập" });
    expect(login.className).toContain("hover:bg-tenant-primary");
    expect(login.className).toContain("hover:text-tenant-primary-foreground");
    expect(login.className).not.toContain("hover:bg-tenant-primary/10");

    const cart = screen.getByTitle("Giỏ hàng");
    expect(cart.className).toContain("hover:bg-tenant-primary");
    expect(cart.className).toContain("hover:text-tenant-primary-foreground");

    fireEvent.click(screen.getByRole("button", { name: "Mở menu" }));
    const mobileLogin = screen.getAllByRole("button", { name: "Đăng nhập" })[1];
    expect(mobileLogin.querySelector("svg")?.getAttribute("class")).toContain(
      "text-tenant-foreground",
    );
  });
});
