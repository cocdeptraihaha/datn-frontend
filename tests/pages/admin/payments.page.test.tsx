import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import api from "@/lib/api";
import { QueryWrapper } from "../../support/test-utils";
import PaymentsPage from "@/app/(app)/admin/payments/page";

const { accessState } = vi.hoisted(() => ({
  accessState: {
    tenantId: "shop-a" as string | null,
    role: "owner" as string | null,
    loading: false,
    can: (() => true) as (permission: string) => boolean,
  },
}));

vi.mock("@/components/admin/AdminAccessProvider", () => ({
  useAdminAccess: () => accessState,
}));

vi.mock("@/lib/api", async () =>
  (await import("../../support/test-mocks")).createApiMockModule(["get", "post"]),
);

afterEach(cleanup);

describe("AdminPaymentsPage", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    accessState.tenantId = "shop-a";
    accessState.role = "owner";
    accessState.loading = false;
    accessState.can = () => true;
    vi.mocked(api.get).mockImplementation(async (url: string) => {
      if (url === "/admin/payments/sepay-bank-hub") {
        return { data: { data: { enabled: true, account: null } } } as never;
      }
      if (url === "/admin/payment-notices") {
        return {
          data: {
            data: [
              {
                id: 9,
                event: "paid",
                title: "Thanh toán thành công",
                message: "Đã nhận thanh toán cho đơn hàng.",
                order_number: "ORD-9",
                amount_dong: 240000,
                created_at: "2026-12-18T10:00:00Z",
              },
            ],
            meta: { current_page: 1, last_page: 1, per_page: 15, total: 1 },
          },
        } as never;
      }
      throw new Error(`Unexpected GET ${url}`);
    });
  });

  it("shows owner navigation links, payment notices and Bank Hub connection", async () => {
    render(<PaymentsPage />, { wrapper: QueryWrapper });

    expect(screen.getByRole("link", { name: /Báo cáo thanh toán/ }).getAttribute("href")).toBe(
      "/admin/payments/report",
    );
    expect(screen.getByRole("link", { name: /Đối soát thanh toán/ }).getAttribute("href")).toBe(
      "/admin/payments/reconciliations",
    );
    expect(screen.getByRole("link", { name: /Hoàn tiền/ }).getAttribute("href")).toBe(
      "/admin/payments/refunds",
    );
    expect(screen.getByRole("link", { name: /Thu hộ COD/ }).getAttribute("href")).toBe(
      "/admin/payments/cod",
    );

    expect(await screen.findByText("Đã nhận thanh toán cho đơn hàng.")).toBeTruthy();
    expect(screen.getByText("ORD-9")).toBeTruthy();

    const noticesCall = vi.mocked(api.get).mock.calls.find(([url]) => url === "/admin/payment-notices");
    expect(noticesCall?.[1]).toMatchObject({ headers: { "X-Tenant-Id": "shop-a" } });
  });

  it("keeps staff on permitted pages without owner-only report or COD links", async () => {
    accessState.role = "staff";
    accessState.can = (permission: string) => permission === "orders.view";

    render(<PaymentsPage />, { wrapper: QueryWrapper });

    expect(screen.getByRole("link", { name: /Đối soát thanh toán/ })).toBeTruthy();
    expect(screen.getByRole("link", { name: /Hoàn tiền/ })).toBeTruthy();
    expect(screen.queryByRole("link", { name: /Báo cáo thanh toán/ })).toBeNull();
    expect(screen.queryByRole("link", { name: /Thu hộ COD/ })).toBeNull();
    expect(screen.getByText(/Chỉ chủ cửa hàng có quyền kết nối tài khoản ngân hàng/)).toBeTruthy();
    expect(await screen.findByText("Đã nhận thanh toán cho đơn hàng.")).toBeTruthy();
  });

  it("allows admin navigation links while keeping Bank Hub owner-only", async () => {
    accessState.role = "admin";

    render(<PaymentsPage />, { wrapper: QueryWrapper });

    expect(screen.getByRole("link", { name: /Báo cáo thanh toán/ })).toBeTruthy();
    expect(screen.getByRole("link", { name: /Thu hộ COD/ })).toBeTruthy();
    expect(screen.getByRole("link", { name: /Đối soát thanh toán/ })).toBeTruthy();
    expect(screen.getByRole("link", { name: /Hoàn tiền/ })).toBeTruthy();
    expect(
      screen.getByText(/Chỉ chủ cửa hàng có quyền kết nối tài khoản ngân hàng/),
    ).toBeTruthy();
    expect(
      vi
        .mocked(api.get)
        .mock.calls.some(([url]) => url === "/admin/payments/sepay-bank-hub"),
    ).toBe(false);
    expect(await screen.findByText("Đã nhận thanh toán cho đơn hàng.")).toBeTruthy();
  });

  it("hides notices and payment links from staff without orders.view", async () => {
    accessState.role = "staff";
    accessState.can = () => false;

    render(<PaymentsPage />, { wrapper: QueryWrapper });

    await waitFor(() => {
      expect(vi.mocked(api.get).mock.calls.some(([url]) => url === "/admin/payment-notices")).toBe(false);
    });
    expect(screen.queryByRole("link", { name: /Đối soát thanh toán/ })).toBeNull();
    expect(screen.queryByText("Thông báo thanh toán")).toBeNull();
  });
});
