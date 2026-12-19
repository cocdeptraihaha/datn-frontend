import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import AdminHeader from "@/components/admin/AdminHeader";

vi.mock("next/navigation", async () =>
  (await import("../../support/test-mocks")).createNavigationMockModule({}),
);

vi.mock("next/link", async () => (await import("../../support/test-mocks")).createLinkMockModule());

vi.mock("@/lib/api", async () =>
  (await import("../../support/test-mocks")).createApiMockModule(["get", "post"], { tenantIdKey: true }),
);

vi.mock("@/lib/useAccessToken", () => ({
  useAccessToken: () => null,
}));

vi.mock("@/components/admin/AdminAccessProvider", () => ({
  useAdminAccess: () => ({
    tenantName: "Nếp Nhà",
    loading: false,
    stores: [],
    role: "owner",
    can: () => true,
  }),
}));

vi.mock("@/components/admin/OrderNotificationBell", () => ({
  OrderNotificationBell: () => null,
}));

vi.mock("@/components/admin/SubscriptionStatusBadge", () => ({
  default: () => null,
}));

vi.mock("@/components/admin/AdminStoreMenu", () => ({
  default: () => null,
}));

vi.mock("@/components/admin/adminNav", () => ({
  adminNavItems: [],
  canShowAdminNavItem: () => true,
  canShowAdminNavSearchItem: () => true,
}));

vi.mock("@/components/ui/app-theme", () => ({
  AppThemeToggle: () => (
    <button
      type="button"
      role="switch"
      aria-checked={false}
      aria-label="Chuyển sang giao diện Tối"
    />
  ),
}));

describe("AdminHeader theme tokens", () => {
  afterEach(() => cleanup());

  it("renders header and search controls with shared semantic tokens", () => {
    const { container } = render(<AdminHeader />);

    const header = container.querySelector("header");
    expect(header?.className).toContain("bg-[var(--app-card)]");
    expect(header?.className).toContain("border-[var(--app-border)]");
    expect(header?.className).toContain("text-[var(--app-card-foreground)]");

    const search = screen.getByLabelText("Tìm kiếm nhanh trong khu quản trị");
    expect(search.className).toContain("border-[var(--app-input)]");
    expect(search.className).toContain("placeholder:text-[var(--app-muted-foreground)]");
    expect(search.className).toContain("focus:ring-[var(--app-focus)]");

    expect(screen.getByRole("switch", { name: "Chuyển sang giao diện Tối" })).toBeTruthy();
  });

  it("does not hardcode surface, text or border color utilities", () => {
    const { container } = render(<AdminHeader />);

    const hardcoded = /(?:^|\s)(?:bg|text|border|ring|divide)-(?:white|black|slate|gray|emerald|rose|amber)\b/;
    for (const element of container.querySelectorAll("[class]")) {
      expect(element.getAttribute("class"), element.outerHTML).not.toMatch(hardcoded);
    }
  });
});
