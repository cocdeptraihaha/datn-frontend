import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import api from "@/lib/api";
import { QueryWrapper } from "@/test-utils";
import AdminRefundsPage from "./page";

const accessState = vi.hoisted(() => ({
  role: "owner" as string | null,
  tenantId: "shop-a" as string | null,
  loading: false,
  permissions: ["*"] as string[],
}));

vi.mock("@/components/admin/AdminAccessProvider", () => ({
  useAdminAccess: () => ({
    ...accessState,
    can: (permission: string) =>
      accessState.permissions.includes("*") || accessState.permissions.includes(permission),
  }),
}));

vi.mock("@/lib/api", () => ({
  default: { get: vi.fn(), post: vi.fn() },
}));

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

const refunds = [
  {
    id: 1,
    order_id: 10,
    order_number: "ORD-10",
    amount_dong: 60000,
    reason: "Khách trả một phần",
    status: "pending",
    created_at: "2026-12-01T09:00:00Z",
  },
  {
    id: 2,
    order_id: 11,
    order_number: "ORD-11",
    amount_dong: 40000,
    reason: "Lỗi hàng",
    status: "pending",
    created_at: "2026-12-01T10:00:00Z",
  },
  {
    id: 3,
    order_id: 12,
    order_number: "ORD-12",
    amount_dong: 120000,
    reason: "Hoàn toàn bộ",
    status: "approved",
    created_at: "2026-12-01T11:00:00Z",
  },
];

const mockGet = () =>
  vi.mocked(api.get).mockImplementation(async (url: string) => {
    if (url === "/admin/refunds") {
      return {
        data: {
          data: refunds,
          meta: { current_page: 1, last_page: 1, per_page: 15, total: refunds.length },
        },
      } as never;
    }
    throw new Error(`Unexpected GET ${url}`);
  });

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.mocked(api.get).mockReset();
  vi.mocked(api.post).mockReset();
});

beforeEach(() => {
  accessState.role = "owner";
  accessState.tenantId = "shop-a";
  accessState.loading = false;
  accessState.permissions = ["*"];
});

describe("admin refunds page", () => {
  it("loads the shop refund list with the tenant header", async () => {
    mockGet();

    render(<AdminRefundsPage />, { wrapper: QueryWrapper });

    expect(await screen.findByText("Khách trả một phần")).toBeTruthy();
    expect(screen.getAllByText("Chờ duyệt").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Đã duyệt").length).toBeGreaterThan(0);
    expect(api.get).toHaveBeenCalledWith(
      "/admin/refunds",
      expect.objectContaining({
        params: { page: 1 },
        headers: { "X-Tenant-Id": "shop-a" },
      }),
    );
  });

  it("approves a pending request once", async () => {
    mockGet();
    vi.mocked(api.post).mockResolvedValue({ data: { message: "Đã duyệt yêu cầu hoàn tiền." } } as never);

    render(<AdminRefundsPage />, { wrapper: QueryWrapper });
    await screen.findByText("Khách trả một phần");

    const row = screen.getByTestId("refund-row-1");
    fireEvent.click(within(row).getByRole("button", { name: "Duyệt" }));

    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith("/admin/refunds/1/approve"),
    );
    expect(api.post).toHaveBeenCalledTimes(1);
  });

  it("requires a rejection reason and posts the trimmed reason", async () => {
    mockGet();
    vi.mocked(api.post).mockResolvedValue({ data: { message: "Đã từ chối." } } as never);

    render(<AdminRefundsPage />, { wrapper: QueryWrapper });
    await screen.findByText("Lỗi hàng");

    const row = screen.getByTestId("refund-row-2");
    fireEvent.click(within(row).getByRole("button", { name: "Từ chối" }));
    const dialog = await screen.findByRole("dialog");

    fireEvent.click(within(dialog).getByRole("button", { name: "Từ chối" }));
    expect(await within(dialog).findByText("Vui lòng nhập lý do từ chối.")).toBeTruthy();
    expect(api.post).not.toHaveBeenCalled();

    fireEvent.change(within(dialog).getByLabelText("Lý do từ chối"), {
      target: { value: "  Thiếu chứng từ  " },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Từ chối" }));

    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith("/admin/refunds/2/reject", {
        reason: "Thiếu chứng từ",
      }),
    );
  });

  it("requires reference and proof note before confirming a refund", async () => {
    mockGet();
    vi.mocked(api.post).mockResolvedValue({ data: { message: "Đã xác nhận." } } as never);

    render(<AdminRefundsPage />, { wrapper: QueryWrapper });
    await screen.findByText("Hoàn toàn bộ");

    const row = screen.getByTestId("refund-row-3");
    fireEvent.click(within(row).getByRole("button", { name: "Xác nhận đã hoàn" }));
    const dialog = await screen.findByRole("dialog");

    fireEvent.click(within(dialog).getByRole("button", { name: "Xác nhận đã hoàn" }));
    expect(await within(dialog).findByText("Vui lòng nhập mã chứng từ hoàn tiền.")).toBeTruthy();
    expect(
      await within(dialog).findByText("Vui lòng nhập ghi chú chứng từ hoàn tiền."),
    ).toBeTruthy();
    expect(api.post).not.toHaveBeenCalled();

    fireEvent.change(within(dialog).getByLabelText("Mã chứng từ hoàn tiền"), {
      target: { value: "BANK-3" },
    });
    fireEvent.change(within(dialog).getByLabelText("Ghi chú chứng từ"), {
      target: { value: "Đã chuyển khoản" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Xác nhận đã hoàn" }));

    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith("/admin/refunds/3/confirm", {
        reference: "BANK-3",
        proof_note: "Đã chuyển khoản",
      }),
    );
  });

  it("hides owner actions from non-owner members and denies viewers without orders.view", async () => {
    mockGet();
    accessState.role = "staff";
    const { rerender } = render(<AdminRefundsPage />, { wrapper: QueryWrapper });
    await screen.findByText("Khách trả một phần");
    expect(screen.queryByRole("button", { name: "Duyệt" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Từ chối" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Xác nhận đã hoàn" })).toBeNull();

    vi.mocked(api.get).mockClear();
    accessState.permissions = [];
    rerender(<AdminRefundsPage />);
    expect(screen.getByText("Bạn không có quyền xem yêu cầu hoàn tiền.")).toBeTruthy();
    expect(api.get).not.toHaveBeenCalled();
  });
});
