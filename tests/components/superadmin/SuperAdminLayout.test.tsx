import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import type { Mock } from "vitest";
import api from "@/lib/api";
import { QueryWrapper } from "../../support/test-utils";
import SuperAdminLayout from "@/app/(app)/superadmin/layout";

vi.mock("@/lib/api", () => ({
  default: { get: vi.fn() },
}));

vi.mock("@/components/superadmin/SuperAdminSidebar", () => ({
  default: () => <div data-testid="superadmin-sidebar" />,
}));

vi.mock("@/components/superadmin/SuperAdminHeader", () => ({
  default: () => <div data-testid="superadmin-header" />,
}));

vi.mock("@/components/superadmin/SupportAccessBanner", () => ({
  default: () => <div data-testid="support-access-banner" />,
}));

vi.mock("@/components/superadmin/SuperAdminAccess", () => ({
  SuperAdminAccessProvider: ({ children }: { children: ReactNode }) => <>{children}</>,
}));

const getRequest = api.get as unknown as Mock;
const originalLocation = window.location;

const setLocation = (pathname = "/superadmin") => {
  const replace = vi.fn();
  Object.defineProperty(window, "location", {
    configurable: true,
    value: { ...originalLocation, pathname, hostname: "platform.localhost", replace },
  });
  return replace;
};

const flush = async () => {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(0);
  });
};

describe("SuperAdminLayout session enforcement", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-20T00:00:00.000Z"));
    getRequest.mockReset();
    localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
    Object.defineProperty(window, "location", {
      configurable: true,
      value: originalLocation,
    });
  });

  it("checks /auth/me, renders the shell, and expires the platform session on schedule", async () => {
    const replace = setLocation();
    localStorage.setItem("access_token", "platform-token");
    localStorage.setItem("tenant_id", "stale-shop");
    getRequest.mockResolvedValue({
      data: {
        data: { id: 1, name: "Root", email: "root@example.com", is_super_admin: true },
        meta: { expires_at: new Date(Date.now() + 8 * 60 * 60 * 1000).toISOString() },
      },
    });

    render(
      <QueryWrapper>
        <SuperAdminLayout>
          <div>protected platform child</div>
        </SuperAdminLayout>
      </QueryWrapper>,
    );
    await flush();

    expect(getRequest).toHaveBeenCalledWith("/auth/me");
    expect(screen.getByText("protected platform child")).toBeTruthy();
    expect(screen.getByTestId("superadmin-header")).toBeTruthy();
    expect(localStorage.getItem("access_token")).toBe("platform-token");
    expect(replace).not.toHaveBeenCalled();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(8 * 60 * 60 * 1000);
    });

    expect(localStorage.getItem("access_token")).toBeNull();
    expect(localStorage.getItem("tenant_id")).toBeNull();
    expect(replace).toHaveBeenCalledExactlyOnceWith("/auth/login");
  });
});
