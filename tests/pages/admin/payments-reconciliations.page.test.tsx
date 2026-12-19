import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import api from "@/lib/api";
import { QueryWrapper } from "../../support/test-utils";
import AdminReconciliationsPage from "@/app/(app)/admin/payments/reconciliations/page";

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
  (await import("../../support/test-mocks")).createApiMockModule(["get", "patch"]),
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

const listRow2 = {
  ...listRow,
  id: 8,
  order_id: 43,
  order_number: "ORD-88",
  transaction_id: "TX-8",
  transfer_code: "BH8",
};

const detail2 = {
  ...listRow2,
  audits: [],
};

const detailById: Record<string, typeof detail | typeof detail2> = {
  "7": detail,
  "8": detail2,
};

const mockGets = () => {
  vi.mocked(api.get).mockImplementation(async (url: string) => {
    if (url === "/admin/payment-reconciliations") {
      return {
        data: {
          data: [listRow, listRow2],
          meta: { current_page: 1, last_page: 1, per_page: 15, total: 2 },
        },
      } as never;
    }
    const detailMatch = url.match(/^\/admin\/payment-reconciliations\/(\d+)$/);
    if (detailMatch && detailById[detailMatch[1]]) {
      return { data: { data: detailById[detailMatch[1]] } } as never;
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

const exceptionRow = (orderNumber: string) => {
  const row = screen.getByText(orderNumber).closest("tr");
  if (!row) throw new Error(`Row not found: ${orderNumber}`);
  return within(row);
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
    expect(screen.getByText("ORD-88")).toBeTruthy();
    expect(screen.getAllByText("Sai mã/tài khoản").length).toBeGreaterThan(0);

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

    fireEvent.click(exceptionRow("ORD-42").getByRole("button", { name: "Xem / xử lý" }));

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
    fireEvent.click(exceptionRow("ORD-42").getByRole("button", { name: "Xem / xử lý" }));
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

    fireEvent.click(exceptionRow("ORD-42").getByRole("button", { name: "Xem chi tiết" }));
    expect(await screen.findByText("Đã kiểm tra sao kê")).toBeTruthy();
    expect(screen.getByText(/Bạn chỉ có quyền xem đối soát/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Lưu cập nhật" })).toBeNull();
  });

  it("updates only the selected exception record", async () => {
    vi.mocked(api.patch).mockResolvedValue({
      data: { data: { ...detail2, status: "resolved", reason: "Đã đối chiếu ORD-88" } },
    } as never);

    render(<AdminReconciliationsPage />, { wrapper: QueryWrapper });
    await screen.findByText("ORD-88");

    fireEvent.click(exceptionRow("ORD-88").getByRole("button", { name: "Xem / xử lý" }));

    expect(await screen.findByText("Chi tiết đối soát #8")).toBeTruthy();
    expect(api.get).toHaveBeenCalledWith(
      "/admin/payment-reconciliations/8",
      expect.objectContaining({ headers: { "X-Tenant-Id": "shop-a" } }),
    );

    const dialog = screen.getByRole("dialog", {
      name: "Chi tiết đối soát #8",
    });
    fireEvent.change(await within(dialog).findByLabelText("Trạng thái"), {
      target: { value: "resolved" },
    });
    await within(dialog).findByRole("option", { name: "Không phân công" });
    fireEvent.change(within(dialog).getByLabelText("Lý do xử lý"), {
      target: { value: "Đã đối chiếu ORD-88" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Lưu cập nhật" }));

    await waitFor(() => expect(api.patch).toHaveBeenCalledTimes(1));
    expect(api.patch).toHaveBeenCalledWith(
      "/admin/payment-reconciliations/8",
      { assignee_id: null, status: "resolved", reason: "Đã đối chiếu ORD-88" },
      { headers: { "X-Tenant-Id": "shop-a" } },
    );
    expect(api.patch).not.toHaveBeenCalledWith(
      "/admin/payment-reconciliations/7",
      expect.anything(),
      expect.anything(),
    );
  });

  it("closes the detail dialog without saving and never PATCHes", async () => {
    render(<AdminReconciliationsPage />, { wrapper: QueryWrapper });
    await screen.findByText("ORD-42");
    fireEvent.click(exceptionRow("ORD-42").getByRole("button", { name: "Xem / xử lý" }));
    expect(await screen.findByText("Lịch sử xử lý")).toBeTruthy();

    const dialog = screen.getByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText("Trạng thái"), {
      target: { value: "resolved" },
    });
    fireEvent.change(within(dialog).getByLabelText("Lý do xử lý"), {
      target: { value: "Chưa lưu" },
    });
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Đóng chi tiết đối soát" }),
    );

    expect(api.patch).not.toHaveBeenCalled();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("keeps update values on PATCH failure and retries successfully", async () => {
    vi.mocked(api.patch)
      .mockRejectedValueOnce({
        response: { status: 422, data: { message: "Lỗi cập nhật đối soát." } },
      })
      .mockResolvedValueOnce({
        data: { data: { ...detail, status: "resolved", assignee_id: 12 } },
      } as never);

    render(<AdminReconciliationsPage />, { wrapper: QueryWrapper });
    await screen.findByText("ORD-42");
    fireEvent.click(exceptionRow("ORD-42").getByRole("button", { name: "Xem / xử lý" }));
    expect(await screen.findByText("Lịch sử xử lý")).toBeTruthy();

    const dialog = screen.getByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText("Trạng thái"), {
      target: { value: "resolved" },
    });
    await within(dialog).findByRole("option", { name: "Lan" });
    fireEvent.change(within(dialog).getByLabelText("Người phụ trách"), {
      target: { value: "12" },
    });
    fireEvent.change(within(dialog).getByLabelText("Lý do xử lý"), {
      target: { value: "Lý do giữ lại" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Lưu cập nhật" }));

    expect(await within(dialog).findByText("Lỗi cập nhật đối soát.")).toBeTruthy();
    expect(api.patch).toHaveBeenCalledTimes(1);
    expect((within(dialog).getByLabelText("Trạng thái") as HTMLSelectElement).value).toBe(
      "resolved",
    );
    expect((within(dialog).getByLabelText("Người phụ trách") as HTMLSelectElement).value).toBe(
      "12",
    );
    expect((within(dialog).getByLabelText("Lý do xử lý") as HTMLTextAreaElement).value).toBe(
      "Lý do giữ lại",
    );
    expect(
      (within(dialog).getByRole("button", { name: "Lưu cập nhật" }) as HTMLButtonElement)
        .disabled,
    ).toBe(false);

    fireEvent.click(within(dialog).getByRole("button", { name: "Lưu cập nhật" }));

    await waitFor(() => expect(api.patch).toHaveBeenCalledTimes(2));
    expect(await within(dialog).findByText("Đã lưu cập nhật đối soát.")).toBeTruthy();
  });

  it("fails closed for staff without orders.view", async () => {
    accessState.can = () => false;

    render(<AdminReconciliationsPage />, { wrapper: QueryWrapper });
    expect(screen.getByText("Bạn không có quyền xem đối soát thanh toán.")).toBeTruthy();
    expect(api.get).not.toHaveBeenCalled();
  });
});
