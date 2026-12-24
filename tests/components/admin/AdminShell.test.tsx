import { useState } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import AdminShell from "@/components/admin/AdminShell";

const mockPathname = vi.hoisted(() => ({ current: "/admin" }));

vi.mock("next/navigation", () => ({
  usePathname: () => mockPathname.current,
}));

vi.mock("@/components/admin/AdminSidebar", () => ({
  default: () => <aside data-testid="merchant-sidebar">Merchant sidebar</aside>,
}));

vi.mock("@/components/admin/AdminHeader", () => ({
  default: () => <header data-testid="admin-header">Admin header</header>,
}));

vi.mock("@/components/admin/AdminAccessBanners", () => ({
  default: () => <div data-testid="admin-banners" />,
}));

vi.mock("@/components/admin/PlatformAnnouncementBanner", () => ({ default: () => null }));

vi.mock("@/components/admin/RenewalReminderBanner", () => ({
  default: () => <div data-testid="renewal-reminder-banner" />,
}));

vi.mock("@/features/ai/admin/MerchantAiAssistant", () => ({
  default: ({ hidden }: { hidden?: boolean }) => (
    <div data-testid="merchant-ai-assistant" data-hidden={hidden ? "true" : "false"} />
  ),
}));

function StatefulChild() {
  const [count, setCount] = useState(0);
  return (
    <button type="button" onClick={() => setCount((value) => value + 1)}>
      child-{count}
    </button>
  );
}

const getSidebarContainer = () =>
  document.getElementById("admin-sidebar") as HTMLElement;

describe("AdminShell sidebar collapse", () => {
  beforeEach(() => {
    mockPathname.current = "/admin";
  });

  afterEach(() => cleanup());

  it("starts expanded on other admin pages and toggles without remounting children", () => {
    render(
      <AdminShell>
        <StatefulChild />
      </AdminShell>,
    );

    expect(screen.getByTestId("admin-header")).toBeTruthy();
    expect(screen.getByTestId("admin-banners")).toBeTruthy();
    expect(screen.getByTestId("merchant-ai-assistant").getAttribute("data-hidden")).toBe("false");

    const sidebar = screen.getByTestId("merchant-sidebar");
    const sidebarContainer = getSidebarContainer();
    expect(sidebarContainer.className).toContain("w-[76px]");
    expect(sidebarContainer.className).toContain("lg:w-[264px]");
    expect(sidebarContainer.hasAttribute("inert")).toBe(false);

    const child = screen.getByRole("button", { name: "child-0" });
    fireEvent.click(child);
    expect(screen.getByRole("button", { name: "child-1" })).toBe(child);

    const collapseButton = screen.getByRole("button", {
      name: "Thu gọn thanh điều hướng",
    });
    expect(collapseButton.getAttribute("aria-expanded")).toBe("true");
    expect(collapseButton.getAttribute("aria-controls")).toBe("admin-sidebar");
    expect(collapseButton.className).toContain("right-0");
    expect(collapseButton.className).toContain("rounded-full");

    fireEvent.click(collapseButton);

    expect(getSidebarContainer().className).toContain("w-0");
    expect(getSidebarContainer().className).not.toContain("w-[76px]");
    expect(getSidebarContainer().getAttribute("aria-hidden")).toBe("true");
    expect(getSidebarContainer().hasAttribute("inert")).toBe(true);
    expect(screen.getByTestId("merchant-sidebar")).toBe(sidebar);
    expect(screen.getByRole("button", { name: "child-1" })).toBe(child);

    const expandButton = screen.getByRole("button", {
      name: "Mở thanh điều hướng",
    });
    expect(expandButton.getAttribute("aria-expanded")).toBe("false");
    expect(expandButton.className).toContain("left-0");
    expect(expandButton.className).toContain("rounded-r-lg");

    fireEvent.click(expandButton);

    expect(getSidebarContainer().className).toContain("w-[76px]");
    expect(getSidebarContainer().className).toContain("lg:w-[264px]");
    expect(sidebarContainer.hasAttribute("inert")).toBe(false);
    expect(screen.getByTestId("merchant-sidebar")).toBe(sidebar);
    expect(screen.getByRole("button", { name: "child-1" })).toBe(child);
  });

  it("defaults collapsed on Puck pages without a header and expands without covering the canvas", () => {
    mockPathname.current = "/admin/online-store/pages/home";

    render(
      <AdminShell>
        <div data-testid="puck-canvas">Puck canvas</div>
      </AdminShell>,
    );

    expect(screen.queryByTestId("admin-header")).toBeNull();
    expect(screen.queryByTestId("admin-banners")).toBeNull();
    expect(screen.getByTestId("merchant-ai-assistant").getAttribute("data-hidden")).toBe("true");

    const shell = document.querySelector(".admin-shell") as HTMLElement;
    expect(shell.className).toContain("h-dvh");
    expect(getSidebarContainer().className).toContain("w-0");
    expect(screen.getByTestId("merchant-sidebar")).toBeTruthy();
    expect(shell.className).not.toContain("[&_.puck-editor-surface]:left-[76px]");

    const expandButton = screen.getByRole("button", {
      name: "Mở thanh điều hướng",
    });
    expect(expandButton.getAttribute("aria-expanded")).toBe("false");

    const canvas = screen.getByTestId("puck-canvas");
    fireEvent.click(expandButton);

    expect(screen.getByTestId("puck-canvas")).toBe(canvas);
    expect(getSidebarContainer().className).toContain("w-[76px]");
    expect(getSidebarContainer().className).toContain("lg:w-[264px]");
    expect(shell.className).toContain("[&_.puck-editor-surface]:w-auto");
    expect(shell.className).toContain("[&_.puck-editor-surface]:left-[76px]");
    expect(shell.className).toContain("lg:[&_.puck-editor-surface]:left-[264px]");
    expect(screen.queryByTestId("admin-header")).toBeNull();

    fireEvent.click(
      screen.getByRole("button", { name: "Thu gọn thanh điều hướng" }),
    );

    expect(getSidebarContainer().className).toContain("w-0");
    expect(shell.className).not.toContain("[&_.puck-editor-surface]:left-[76px]");
    expect(screen.queryByTestId("admin-header")).toBeNull();
    expect(screen.getByTestId("puck-canvas")).toBe(canvas);
  });

  it("resets to the route default when entering or leaving Puck", () => {
    const { rerender } = render(
      <AdminShell>
        <StatefulChild />
      </AdminShell>,
    );

    expect(
      screen
        .getByRole("button", { name: "Thu gọn thanh điều hướng" })
        .getAttribute("aria-expanded"),
    ).toBe("true");

    mockPathname.current = "/admin/online-store/pages/home/";
    rerender(
      <AdminShell>
        <StatefulChild />
      </AdminShell>,
    );

    expect(screen.queryByTestId("admin-header")).toBeNull();
    expect(getSidebarContainer().className).toContain("w-0");
    expect(
      screen
        .getByRole("button", { name: "Mở thanh điều hướng" })
        .getAttribute("aria-expanded"),
    ).toBe("false");

    mockPathname.current = "/admin/orders";
    rerender(
      <AdminShell>
        <StatefulChild />
      </AdminShell>,
    );

    expect(screen.getByTestId("admin-header")).toBeTruthy();
    expect(getSidebarContainer().className).toContain("w-[76px]");
    expect(
      screen
        .getByRole("button", { name: "Thu gọn thanh điều hướng" })
        .getAttribute("aria-expanded"),
    ).toBe("true");
  });
  it("shows the renewal reminder on admin pages except subscription routes", () => {
    const { rerender } = render(
      <AdminShell>
        <StatefulChild />
      </AdminShell>,
    );

    expect(screen.getByTestId("renewal-reminder-banner")).toBeTruthy();

    for (const route of [
      "/admin/subscription",
      "/admin/subscription/",
      "/admin/subscription/invoices/5",
    ]) {
      mockPathname.current = route;
      rerender(
        <AdminShell>
          <StatefulChild />
        </AdminShell>,
      );
      expect(screen.queryByTestId("renewal-reminder-banner")).toBeNull();
    }

    mockPathname.current = "/admin/orders";
    rerender(
      <AdminShell>
        <StatefulChild />
      </AdminShell>,
    );
    expect(screen.getByTestId("renewal-reminder-banner")).toBeTruthy();
  });});
