import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import api from "@/lib/api";
import { QueryWrapper } from "@/test-utils";
import AdminReconciliationsPage from "./page";

const { accessState } = vi.hoisted(() => ({
  accessState: {
    tenantId: "shop-a" as string | null,
    role: "owner" as string | null,
    loading: false,
    canWrite: true,
    can: (() => true) as (permission: string) => boolean,
  },
}));

vi.mock("@/components/admin/AdminAccessProvider", () => ({
  useAdminAccess: () => accessState,
}));

vi.mock("@/lib/api", async () =>
  (await import("@/test-mocks")).createApiMockModule(["get", "patch"]),
);

const listRow = {
  id: 7,
  order_id: 42,
  order_number: "ORD-42",
  source: "bank_hub_ipn",
  issue: "unmatched_reference",
  transaction_id: "TX-7",
  transfer_code: "BH7",
  expected_dong: 240000,
  received_dong: 240000,
  account_matches_shop: false,
  received_account_last4: "9999",
  status: "open",
  assignee_id: null,
  reason: null,
  created_at: "2026-12-18T10:00:00.000Z",
};

const detail = {
  ...listRow,
  audits: [
    {
      id: 1,
      actor_id: 5,
      action: "updated",
      from_status: "open",
      to_status: "resolved",
      from_assignee_id: null,
      to_assignee_id: 12,
      reason: "Đã kiểm tra sao kê",
      created_at: "2026-12-18T11:00:00.000Z",
    },
  ],
};

const mockGets = () => {
  vi.mocked(api.get).mockImplementation(async (url: string) => {
    if (url === "/admin/payment-reconciliations") {
      return {
        data: {
          data: [listRow],
          meta: { current_page: 1, last_page: 1, per_page: 15, total: 1 },
        },
      } as never;
    }
    if (url === "/admin/payment-reconciliations/7") {
      return { data: { data: detail } } as never;
    }
    if (url === "/admin/staff") {
      return {
        data: {
          data: [{ id: 1, user_id: 12, role: "staff", user: { id: 12, name: "Lan", email: "lan@example.test" } }],
        },
      } as never;
    }
    throw new Error(`Unexpected GET ${url}`);
  });
};

afterEach(cleanup);

describe("AdminReconciliationsPage", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    accessState.tenantId = "shop-a";
    accessState.role = "owner";
    accessState.loading = false;
    accessState.canWrite = true;
    accessState.can = () => true;
    mockGets();
  });

  it("lists exceptions and applies status and order filters", async () => {
    render(<AdminReconciliationsPage />, { wrapper: QueryWrapper });

    expect(await screen.findByText("ORD-42")).toBeTruthy();
    expect(screen.getByText("Sai mã/tài khoản")).toBeTruthy();

    fireEvent.change(screen.getByLabelText("Trạng thái"), { target: { value: "resolved" } });
    fireEvent.change(screen.getByLabelText(/Mã đơn hàng/), { target: { value: "42" } });

    await waitFor(() => {
      const calls = vi.mocked(api.get).mock.calls.filter(([url]) => url === "/admin/payment-reconciliations");
      const last = calls.at(-1);
      expect(last?.[1]).toMatchObject({
        params: { page: 1, status: "resolved", order_id: 42 },
        headers: { "X-Tenant-Id": "shop-a" },
      });
    });
  });

  it("loads detail history and PATCHes assignee, status and reason", async () => {
    vi.mocked(api.patch).mockResolvedValue({
      data: { data: { ...detail, status: "resolved", assignee_id: 12 } },
    } as never);

    render(<AdminReconciliationsPage />, { wrapper: QueryWrapper });
    await screen.findByText("ORD-42");

    fireEvent.click(screen.getByRole("button", { name: "Xem / xử lý" }));

    expect(await screen.findByText("Chi tiết đối soát #7")).toBeTruthy();
    expect(await screen.findByText("Đã kiểm tra sao kê")).toBeTruthy();
    expect(screen.getByText("Đang mở → Đã xử lý")).toBeTruthy();

    const dialog = screen.getByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText("Trạng thái"), { target: { value: "resolved" } });
    await within(dialog).findByRole("option", { name: "Lan" });
    fireEvent.change(within(dialog).getByLabelText("Người phụ trách"), { target: { value: "12" } });
    fireEvent.change(within(dialog).getByLabelText("Lý do xử lý"), {
      target: { value: "Đã đối chiếu sao kê ngân hàng" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Lưu cập nhật" }));

    await waitFor(() => expect(api.patch).toHaveBeenCalledTimes(1));
    expect(api.patch).toHaveBeenCalledWith(
      "/admin/payment-reconciliations/7",
      { assignee_id: 12, status: "resolved", reason: "Đã đối chiếu sao kê ngân hàng" },
      { headers: { "X-Tenant-Id": "shop-a" } },
    );
    expect(await screen.findByText("Đã lưu cập nhật đối soát.")).toBeTruthy();
  });

  it("requires a reason before closing an exception", async () => {
    render(<AdminReconciliationsPage />, { wrapper: QueryWrapper });
    await screen.findByText("ORD-42");
    fireEvent.click(screen.getByRole("button", { name: "Xem / xử lý" }));
    expect(await screen.findByText("Lịch sử xử lý")).toBeTruthy();

    const dialog = screen.getByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText("Trạng thái"), { target: { value: "dismissed" } });
    fireEvent.change(within(dialog).getByLabelText("Lý do xử lý"), { target: { value: "  " } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Lưu cập nhật" }));

    expect(await within(dialog).findByText("Vui lòng nhập lý do khi đóng hoặc bỏ qua ngoại lệ.")).toBeTruthy();
    expect(api.patch).not.toHaveBeenCalled();
  });

  it("lets view-only staff inspect history without workflow controls", async () => {
    accessState.can = (permission: string) => permission === "orders.view";

    render(<AdminReconciliationsPage />, { wrapper: QueryWrapper });
    await screen.findByText("ORD-42");

    fireEvent.click(screen.getByRole("button", { name: "Xem chi tiết" }));
    expect(await screen.findByText("Đã kiểm tra sao kê")).toBeTruthy();
    expect(screen.getByText(/Bạn chỉ có quyền xem đối soát/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Lưu cập nhật" })).toBeNull();
  });

  it("fails closed for staff without orders.view", async () => {
    accessState.can = () => false;

    render(<AdminReconciliationsPage />, { wrapper: QueryWrapper });
    expect(screen.getByText("Bạn không có quyền xem đối soát thanh toán.")).toBeTruthy();
    expect(api.get).not.toHaveBeenCalled();
  });
});
