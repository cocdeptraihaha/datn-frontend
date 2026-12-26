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
    updatedAt: 0,
  },
}));

vi.mock("@/features/catalog/queries", () => ({
  useTenantInfoQuery: () => ({ data: infoState.payload, dataUpdatedAt: infoState.updatedAt })
}));

afterEach(() => {
  cleanup();
  clearStorefrontSuspension();
  infoState.updatedAt = 0;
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

  it("shows generic subscription closure and existing order guidance without billing information", () => {
    infoState.payload = { data: { status: "active", open_for_sales: false, notice: {
      code: "subscription_required", message: "Cửa hàng tạm ngừng nhận đơn mới.",
      reason: "Expired subscription", suspension_until: "2026-12-20T10:00:00Z",
    } } };
    render(<StorefrontSuspensionBanner />);
    expect(screen.getByText("Cửa hàng tạm ngừng nhận đơn mới.")).toBeTruthy();
    expect(screen.getByText(/theo dõi đơn đã đặt/)).toBeTruthy();
    expect(screen.queryByText("Expired subscription")).toBeNull();
    expect(screen.queryByText(/Dự kiến mở lại/)).toBeNull();
  });

  it("honors checkout closure despite a stale active cache, reopens on fresh status", () => {
    infoState.updatedAt = Date.now() - 1000;
    infoState.payload = { data: { status: "active", open_for_sales: true, notice: null } };
    const view = render(<StorefrontSuspensionBanner />);
    expect(screen.queryByTestId("storefront-suspension-banner")).toBeNull();
    act(() => notifyStorefrontSuspended({ code: "subscription_required", message: "Cửa hàng tạm ngừng nhận đơn mới." }));
    expect(screen.getByTestId("storefront-suspension-banner")).toBeTruthy();
    infoState.updatedAt = Date.now() + 1000;
    view.rerender(<StorefrontSuspensionBanner />);
    expect(screen.queryByTestId("storefront-suspension-banner")).toBeNull();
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
