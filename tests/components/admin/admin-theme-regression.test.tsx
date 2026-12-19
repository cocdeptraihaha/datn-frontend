import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { StatusPill } from "@/components/admin/AdminUI";
import {
  FulfillmentStatusBadge,
  OrderStatusBadge,
  PaymentMethodChip,
  PaymentStatusBadge,
} from "@/components/admin/OrderStatusBadges";
import {
  APP_THEME_STORAGE_KEY,
  AppThemeProvider,
  AppThemeToggle,
} from "@/components/ui/app-theme";

const mockMatchMedia = (dark: boolean) => {
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    value: (query: string) => ({
      matches: dark,
      media: query,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    }),
  });
};

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  window.localStorage.clear();
  document.documentElement.removeAttribute("data-app-theme");
});

describe("Merchant Admin semantic theme rendering", () => {
  it("maps status pills and order badges to readable status token sets", () => {
    render(
      <>
        <StatusPill status="open" />
        <StatusPill status="completed" />
        <StatusPill status="cancelled" />
        <OrderStatusBadge status="open" />
        <PaymentStatusBadge status="paid" />
        <FulfillmentStatusBadge status="unfulfilled" />
        <PaymentMethodChip method="cod" />
      </>,
    );

    const badgeClass = (label: string) => screen.getByText(label).className;

    expect(badgeClass("Chờ xử lý")).toContain("var(--app-warning-bg)");
    expect(badgeClass("Chờ xử lý")).toContain("var(--app-warning)");
    expect(badgeClass("Hoàn tất")).toContain("var(--app-success-bg)");
    expect(badgeClass("Hoàn tất")).toContain("var(--app-success)");
    expect(badgeClass("Đã hủy")).toContain("var(--app-danger-bg)");
    expect(badgeClass("Đã hủy")).toContain("var(--app-danger)");
    expect(badgeClass("Mới tạo")).toContain("var(--app-info-bg)");
    expect(badgeClass("Mới tạo")).toContain("var(--app-info)");
    expect(badgeClass("Đã thanh toán")).toContain("var(--app-success)");
    expect(badgeClass("Chưa giao")).toContain("var(--app-muted-foreground)");
    expect(badgeClass("COD")).toContain("var(--app-muted)");
  });

  it("keeps the single theme toggle persisted and seeded from the system preference", async () => {
    mockMatchMedia(true);
    window.localStorage.clear();

    render(
      <AppThemeProvider>
        <AppThemeToggle />
      </AppThemeProvider>,
    );

    const toggle = await screen.findByRole("switch", {
      name: "Chuyển sang giao diện Sáng",
    });
    expect(toggle.getAttribute("aria-checked")).toBe("true");

    fireEvent.click(toggle);

    await waitFor(() =>
      expect(window.localStorage.getItem(APP_THEME_STORAGE_KEY)).toBe("light"),
    );
    expect(document.documentElement.getAttribute("data-app-theme")).toBe("light");
  });
});
