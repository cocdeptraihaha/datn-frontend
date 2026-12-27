import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import StoreHeader from "@/components/storefront/StoreHeader";

const { pushMock, openLoginMock } = vi.hoisted(() => ({
  pushMock: vi.fn(),
  openLoginMock: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useParams: () => ({ store: "nep-nha" }),
  useRouter: () => ({ push: pushMock }),
}));

vi.mock("@/features/catalog/queries", () => ({
  useTenantInfoQuery: () => ({ data: undefined })
}));

vi.mock("@/components/storefront/CustomerAuthProvider", () => ({
  useCustomerAuth: () => ({ account: null }),
}));

vi.mock("@/components/storefront/CustomerLoginProvider", () => ({
  useCustomerLogin: () => ({ openLogin: openLoginMock }),
}));

vi.mock("@/components/storefront/HeaderSearch", () => ({ default: () => null }));
vi.mock("@/components/storefront/StorefrontBanners", () => ({ default: () => null }));
vi.mock("@/components/storefront/StorefrontSuspensionBanner", () => ({ default: () => null }));
vi.mock("@/components/storefront/StorefrontThemeProvider", () => ({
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

  it("keeps the selected category accessible and every chip usable in the scroll rail", () => {
    const onSelectCategory = vi.fn();
    const props = {
      tenantName: "Nếp Nhà",
      categories: [
        { id: 1, name: "Quần & Chân Váy", slug: "quan-chan-vay" },
        { id: 2, name: "Quần Short", slug: "quan-short" },
      ],
      onSelectCategory,
    };
    const { rerender } = render(<StoreHeader {...props} selectedCategory="quan-chan-vay" />);
    const rail = within(screen.getByRole("navigation", { name: "Danh mục sản phẩm" }));

    expect(rail.getByRole("button", { current: "page" }).textContent).toBe("Quần & Chân Váy");
    fireEvent.click(rail.getByRole("button", { name: "Quần Short" }));
    fireEvent.click(rail.getByRole("button", { name: "Tất cả" }));
    expect(onSelectCategory.mock.calls).toEqual([["quan-short"], [""]]);
    rerender(<StoreHeader {...props} selectedCategory="all" />);
    expect(rail.getByRole("button", { current: "page" }).textContent).toBe("Tất cả");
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

  it("uses mobile-friendly touch targets and label sizes", () => {
    render(
      <StoreHeader
        tenantName="Nếp Nhà"
        categories={[{ id: 1, name: "Áo thun", slug: "ao-thun" }]}
      />,
    );

    const menuButton = screen.getByRole("button", { name: "Mở menu" });
    expect(menuButton.className).toContain("max-sm:h-11");
    expect(menuButton.className).toContain("max-sm:w-11");

    expect(screen.getByTitle("Giỏ hàng").className).toContain("max-sm:h-11");

    fireEvent.click(menuButton);

    const mobileLogin = screen.getAllByRole("button", { name: "Đăng nhập" })[1];
    expect(mobileLogin.className).toContain("min-h-12");
    expect(mobileLogin.className).toContain("text-base");

    const chip = screen
      .getAllByRole("button", { name: "Tất cả" })
      .find((button) => button.classList.contains("min-h-11"));
    expect(chip).toBeTruthy();
    expect(chip?.className).toContain("text-sm");
    expect(chip?.className).toContain("break-words");
    expect(screen.getByText("Danh mục").className).toContain("text-sm");
  });
});
