import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  clearStorefrontSuspension,
  notifyStorefrontSuspended,
} from "@/lib/storefront-suspension";
import StorefrontSuspensionBanner from "@/components/storefront/StorefrontSuspensionBanner";

const { infoState } = vi.hoisted(() => ({
  infoState: {
    payload: null as unknown,
  },
}));

vi.mock("@/features/catalog/queries", () => ({
  useTenantInfoQuery: () => ({ data: infoState.payload })
}));

afterEach(() => {
  cleanup();
  clearStorefrontSuspension();
});

describe("StorefrontSuspensionBanner", () => {
  it("renders the suspension notice from tenant-info shop status", () => {
    infoState.payload = {
      data: {
        status: "suspended",
        open_for_sales: false,
        notice: {
          code: "tenant_suspended",
          message: "Cửa hàng tạm dừng nhận đơn. Bảo trì hệ thống.",
          reason: "Bảo trì hệ thống",
          support_email: "support@tenantify.local",
          suspension_until: "2026-12-20T10:00:00Z",
        },
      },
    };

    render(<StorefrontSuspensionBanner />);

    expect(screen.getByTestId("storefront-suspension-banner")).toBeTruthy();
    expect(screen.getByText(/Cửa hàng tạm dừng nhận đơn/)).toBeTruthy();
    expect(screen.getByText("Bảo trì hệ thống")).toBeTruthy();
    expect(screen.getByRole("link", { name: "support@tenantify.local" }).getAttribute("href")).toBe(
      "mailto:support@tenantify.local",
    );
  });

  it("renders nothing for an active shop status", () => {
    infoState.payload = { data: { status: "active", open_for_sales: true, notice: null } };

    render(<StorefrontSuspensionBanner />);

    expect(screen.queryByTestId("storefront-suspension-banner")).toBeNull();
  });

  it("shows the notice after a 423 suspension response arrives", () => {
    infoState.payload = { data: { status: "active", open_for_sales: true, notice: null } };

    render(<StorefrontSuspensionBanner />);
    expect(screen.queryByTestId("storefront-suspension-banner")).toBeNull();

    act(() => {
      notifyStorefrontSuspended({
        code: "tenant_suspended",
        message: "Cửa hàng đang tạm dừng nhận đơn. Vừa bị tạm khóa.",
        reason: "Quá hạn thanh toán",
        support_email: "help@tenantify.local",
      });
    });

    expect(screen.getByTestId("storefront-suspension-banner")).toBeTruthy();
    expect(screen.getByText(/Vừa bị tạm khóa/)).toBeTruthy();
    expect(screen.getByText("Quá hạn thanh toán")).toBeTruthy();
    expect(screen.getByRole("link", { name: "help@tenantify.local" })).toBeTruthy();
  });
});
