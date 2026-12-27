import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import api from "@/lib/api";
import { QueryWrapper, createSuperAdminAccess } from "../../support/test-utils";
import { SuperAdminAccessProvider } from "@/components/superadmin/SuperAdminAccess";
import SuperAdminPaymentsPage from "@/app/(app)/superadmin/payments/page";

vi.mock("@/lib/api", () => ({
  TENANT_ID_KEY: "tenant_id",
  default: { get: vi.fn() },
}));

vi.mock("sonner", () => ({
  toast: { error: vi.fn(), success: vi.fn(), warning: vi.fn() },
}));

const unmatchedRow = {
  id: 11,
  source: "bank_hub_ipn",
  transaction_id: "TX-11",
  transfer_type: "credit",
  issue: "unmatched_reference",
  transfer_code: "BH11",
  expected_dong: 240000,
  received_dong: 230000,
  account_matches_shop: false,
  received_account_last4: "9999",
  status: "open",
  created_at: "2026-12-18T10:00:00Z",
};

const testShop = {
  tenant: { id: "test-shop", name: "Shop thử nghiệm" },
  connection: { connected: true, environment: "sandbox" },
  stats: { sandbox_payment_events: 2, real_payment_events: 616, webhook_failures: 4 },
};

const mockGets = (shop?: typeof testShop) => {
  vi.mocked(api.get).mockImplementation(async (url: string) => {
    if (url === "/superadmin/payment-monitoring") {
      return { data: { data: { generated_at: "2026-12-18T10:00:00Z", partial: false, tenants: shop ? [shop] : [] } } } as never;
    }
    if (shop && url === "/superadmin/payment-monitoring/test-shop") {
      return { data: { data: shop } } as never;
    }
    if (url === "/superadmin/payments/unmatched") {
      return {
        data: {
          data: [unmatchedRow],
          meta: { current_page: 1, last_page: 1, per_page: 15, total: 1 },
        },
      } as never;
    }
    throw new Error(`Unexpected GET ${url}`);
  });
};

afterEach(cleanup);

describe("SuperAdminPaymentsPage unmatched queue", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mockGets();
  });

  it("loads /superadmin/payments/unmatched and renders the queue with filters", async () => {
    render(
      <SuperAdminAccessProvider initialAccess={createSuperAdminAccess()}>
        <SuperAdminPaymentsPage />
      </SuperAdminAccessProvider>,
      { wrapper: QueryWrapper },
    );

    expect(await screen.findByText("TX-11")).toBeTruthy();
    expect(screen.getAllByText("Sai mã/tài khoản").length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText("Không khớp (…9999)")).toBeTruthy();
    expect(screen.getAllByText("Đang mở").length).toBeGreaterThanOrEqual(2);

    const call = vi.mocked(api.get).mock.calls.find(([url]) => url === "/superadmin/payments/unmatched");
    expect(call?.[1]).toMatchObject({
      params: { status: "open", page: 1 },
    });

    fireEvent.change(screen.getByLabelText("Loại vấn đề"), { target: { value: "duplicate" } });

    await waitFor(() => {
      const calls = vi
        .mocked(api.get)
        .mock.calls.filter(([url]) => url === "/superadmin/payments/unmatched");
      expect(calls.at(-1)?.[1]).toMatchObject({
        params: { status: "open", page: 1, issue: "duplicate" },
      });
    });
  });

  it("shows the combined payment-event count in the list and detail without individual environment tallies", async () => {
    mockGets(testShop);
    render(
      <SuperAdminAccessProvider initialAccess={createSuperAdminAccess()}>
        <SuperAdminPaymentsPage />
      </SuperAdminAccessProvider>,
      { wrapper: QueryWrapper },
    );

    expect(await screen.findByText("618", { exact: true })).toBeTruthy();
    expect(screen.getByText("Kết nối thử nghiệm. Tiền đơn hàng chuyển trực tiếp về cửa hàng.")).toBeTruthy();
    expect(screen.getByText("Webhook lỗi: 4")).toBeTruthy();
    expect(screen.queryByText(/Sandbox:|Thật:/)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Chi tiết", exact: true }));

    const detail = await screen.findByRole("dialog");
    expect(await within(detail).findByText("618", { exact: true })).toBeTruthy();
    expect(within(detail).getByText("Webhook lỗi")).toBeTruthy();
    expect(within(detail).queryByText(/Sandbox:|Thật:/)).toBeNull();
  });

  it("denies access without operations.view", async () => {
    render(
      <SuperAdminAccessProvider
        initialAccess={createSuperAdminAccess({ permissions: ["tenants.view"] })}
      >
        <SuperAdminPaymentsPage />
      </SuperAdminAccessProvider>,
      { wrapper: QueryWrapper },
    );

    expect(screen.getByText(/Bạn không có quyền xem giám sát thanh toán/)).toBeTruthy();
    expect(api.get).not.toHaveBeenCalled();
  });
});
