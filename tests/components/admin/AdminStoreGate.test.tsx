import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import AdminLayout from "@/app/(app)/admin/layout";
import api from "@/lib/api";
import { QueryWrapper } from "../../support/test-utils";

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...rest
  }: {
    href: string | { pathname?: string };
    children: ReactNode;
  }) => (
    <a href={typeof href === "string" ? href : "#"} {...rest}>
      {children}
    </a>
  ),
}));

vi.mock("@/components/admin/AdminSidebar", () => ({
  default: () => <div data-testid="admin-sidebar" />,
}));

vi.mock("@/components/admin/AdminHeader", () => ({
  default: () => <div data-testid="admin-header" />,
}));

const originalLocation = window.location;

describe("AdminLayout store gate", () => {
  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_ROOT_DOMAIN", "localhost");
    vi.stubEnv("NEXT_PUBLIC_PLATFORM_DOMAIN", "platform.localhost");
    localStorage.setItem("access_token", "fixture-token");
  });

  afterEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    Object.defineProperty(window, "location", {
      configurable: true,
      value: originalLocation,
    });
  });

  it("hides the shell and skips access-context when the user has no store", async () => {
    const getSpy = vi.spyOn(api, "get").mockResolvedValue({
      data: { data: { tenants: [] } },
    } as never);

    render(
      <QueryWrapper>
        <AdminLayout>
          <div>protected child</div>
        </AdminLayout>
      </QueryWrapper>
    );

    expect(await screen.findByText("Chào mừng đến với Tenantify")).toBeTruthy();

    await waitFor(() => {
      expect(getSpy).toHaveBeenCalled();
    });

    expect(screen.queryByText("protected child")).toBeNull();
    expect(screen.queryByTestId("admin-sidebar")).toBeNull();
    expect(screen.queryByTestId("admin-header")).toBeNull();

    const createStoreLink = screen.getByRole("link", {
      name: /Tạo cửa hàng/i,
    });
    expect(createStoreLink.getAttribute("href")).toBe("/subscription");

    const calledUrls = getSpy.mock.calls.map(([url]) => String(url));
    expect(calledUrls.filter((url) => url.includes("/auth/me"))).toHaveLength(1);
    expect(
      calledUrls.some((url) => url.includes("/admin/access-context"))
    ).toBe(false);
  });

  it("blocks the shell on a mismatched store subdomain without loading access-context", async () => {
    Object.defineProperty(window, "location", {
      configurable: true,
      value: { ...originalLocation, hostname: "shopld.localhost" },
    });
    const getSpy = vi.spyOn(api, "get").mockResolvedValue({
      data: { data: { tenants: [{ id: "other-shop" }] } },
    } as never);

    render(
      <QueryWrapper>
        <AdminLayout>
          <div>protected child</div>
        </AdminLayout>
      </QueryWrapper>,
    );

    expect(await screen.findByText("Không có quyền truy cập")).toBeTruthy();
    expect(screen.queryByText("protected child")).toBeNull();
    expect(screen.queryByTestId("admin-sidebar")).toBeNull();
    expect(screen.queryByTestId("admin-header")).toBeNull();
    expect(
      screen.getByRole("link", { name: /Đăng nhập tài khoản khác/ }).getAttribute("href"),
    ).toBe("/auth/login?switch=1");

    await waitFor(() => expect(getSpy).toHaveBeenCalled());
    const calledUrls = getSpy.mock.calls.map(([url]) => String(url));
    expect(calledUrls.filter((url) => url.includes("/auth/me"))).toHaveLength(1);
    expect(calledUrls.some((url) => url.includes("/admin/access-context"))).toBe(false);
  });
});
