import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import api from "@/lib/api";
import { QueryWrapper } from "../../support/test-utils";
import AdminAfterSalesReportPage from "@/app/(app)/admin/after-sales/report/page";

const accessState = vi.hoisted(() => ({
  role: "owner" as string | null,
  tenantId: "shop-a" as string | null,
  loading: false,
  permissions: ["*"] as string[],
}));

vi.mock("next/link", async () =>
  (await import("../../support/test-mocks")).createLinkMockModule(),
);
vi.mock("@/lib/api", async () =>
  (await import("../../support/test-mocks")).createApiMockModule(["get"]),
);
vi.mock("@/components/admin/AdminAccessProvider", async () =>
  (await import("../../support/test-mocks")).createPermissionsAccessMockModule(
    accessState,
  ),
);

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.mocked(api.get).mockReset();
});

beforeEach(() => {
  accessState.role = "owner";
  accessState.tenantId = "shop-a";
  accessState.loading = false;
  accessState.permissions = ["*"];
});

describe("admin after-sales report page", () => {
  it("loads the report and renders refund, exchange and return totals", async () => {
    vi.mocked(api.get).mockResolvedValue({
      data: {
        data: {
          filters: { from: null, to: null },
          summary: {
            refund_total_dong: 250000,
            sandbox_refund_total_dong: 50000,
            refund_count: 3,
            exchange_quantity: 4,
            exchange_count: 2,
            return_quantity: 5,
            return_count: 2,
          },
        },
      },
    } as never);

    render(<AdminAfterSalesReportPage />, { wrapper: QueryWrapper });

    expect(await screen.findByText("Tổng tiền hoàn")).toBeTruthy();
    expect(screen.getByText("Số lượng đổi hàng")).toBeTruthy();
    expect(screen.getByText("Số lượng trả hàng")).toBeTruthy();
    expect(screen.getAllByText(/250\.000/).length).toBeGreaterThan(0);
    expect(api.get).toHaveBeenCalledWith(
      "/admin/after-sales/report",
      expect.objectContaining({
        headers: { "X-Tenant-Id": "shop-a" },
      }),
    );
    const backLink = screen.getByRole("link", { name: "Danh sách yêu cầu" });
    expect(backLink.getAttribute("href")).toBe("/admin/after-sales");
  });

  it("denies users without returns.view", async () => {
    accessState.permissions = ["orders.view"];
    render(<AdminAfterSalesReportPage />, { wrapper: QueryWrapper });

    expect(
      screen.getByText("Bạn không có quyền xem báo cáo đổi trả / hoàn tiền."),
    ).toBeTruthy();
    expect(api.get).not.toHaveBeenCalled();
  });
});
