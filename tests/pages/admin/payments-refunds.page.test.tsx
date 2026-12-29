import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import api from "@/lib/api";
import { QueryWrapper } from "../../support/test-utils";
import RefundRequestRow from "@/features/admin/payments/refunds/RefundRequestRow";
import AdminRefundsPage from "@/app/(app)/admin/payments/refunds/page";

const navigation = vi.hoisted(() => ({ search: "" }));
vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams(navigation.search) }));

const accessState = vi.hoisted(() => ({
  role: "owner" as string | null,
  tenantId: "shop-a" as string | null,
  loading: false,
  switchingStoreId: null as string | null,
  permissions: ["*"] as string[],
}));

vi.mock("@/components/admin/AdminAccessProvider", async () =>
  (await import("../../support/test-mocks")).createPermissionsAccessMockModule(accessState),
);
vi.mock("@/lib/api", async () =>
  (await import("../../support/test-mocks")).createApiMockModule(["get", "post"]),
);
vi.mock("sonner", async () =>
  (await import("../../support/test-mocks")).createSonnerMockModule(["success", "error"]),
);
vi.mock("next/link", async () =>
  (await import("../../support/test-mocks")).createLinkMockModule(),
);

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
  navigation.search = "";
  accessState.role = "owner";
  accessState.tenantId = "shop-a";
  accessState.loading = false;
  accessState.switchingStoreId = null;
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

  it("opens only the exact refund record and does not trigger an action", async () => {
    navigation.search = "refund_id=2&tenant=shop-a";
    mockGet(); // Defensively do not display other records, even with a stale list response.
    render(<AdminRefundsPage />, { wrapper: QueryWrapper });
    expect(await screen.findByTestId("refund-row-2")).toBeTruthy();
    expect(screen.queryByTestId("refund-row-1")).toBeNull();
    expect(screen.queryByTestId("refund-row-3")).toBeNull();
    expect(api.get).toHaveBeenCalledWith("/admin/refunds", expect.objectContaining({
      params: { page: 1, refund_id: 2 }, headers: { "X-Tenant-Id": "shop-a" },
    }));
    expect(screen.getByRole("link", { name: "Xem toàn bộ danh sách" }).getAttribute("href")).toBe("/admin/payments/refunds");
    expect(api.post).not.toHaveBeenCalled();
  });

  it("shows an explicit missing record rather than a broad list for unknown refund ID", async () => {
    navigation.search = "refund_id=999&tenant=shop-a";
    mockGet();
    render(<AdminRefundsPage />, { wrapper: QueryWrapper });
    expect(await screen.findByText("Không tìm thấy hồ sơ hoàn tiền")).toBeTruthy();
    expect(screen.queryByTestId("refund-row-1")).toBeNull();
    expect(api.post).not.toHaveBeenCalled();
  });

  it("blocks invalid links, other tenant links and users without orders.view before querying", async () => {
    navigation.search = "refund_id=abc&tenant=shop-a";
    mockGet();
    const view = render(<AdminRefundsPage />, { wrapper: QueryWrapper });
    expect(await screen.findByText("Mã hồ sơ hoàn tiền không hợp lệ.")).toBeTruthy();
    expect(api.get).not.toHaveBeenCalled();
    navigation.search = "refund_id=1&tenant=shop-b";
    view.rerender(<AdminRefundsPage />);
    expect(await screen.findByText("Liên kết hoàn tiền thuộc cửa hàng khác.")).toBeTruthy();
    expect(api.get).not.toHaveBeenCalled();
    navigation.search = "refund_id=1&tenant=shop-a";
    accessState.permissions = [];
    view.rerender(<AdminRefundsPage />);
    expect(await screen.findByText("Bạn không có quyền xem yêu cầu hoàn tiền.")).toBeTruthy();
    expect(api.get).not.toHaveBeenCalled();
  });

  it("hides the exact record immediately when the merchant changes shops", async () => {
    navigation.search = "refund_id=2&tenant=shop-a";
    mockGet();
    const view = render(<AdminRefundsPage />, { wrapper: QueryWrapper });
    await screen.findByTestId("refund-row-2");
    accessState.tenantId = "shop-b";
    view.rerender(<AdminRefundsPage />);
    expect(screen.queryByTestId("refund-row-2")).toBeNull();
    expect(await screen.findByText("Liên kết hoàn tiền thuộc cửa hàng khác.")).toBeTruthy();
    expect(vi.mocked(api.get).mock.calls.every(([, config]) => config?.headers?.["X-Tenant-Id"] === "shop-a")).toBe(true);
  });

  it("approves a pending request once", async () => {
    mockGet();
    vi.mocked(api.post).mockResolvedValue({ data: { message: "Đã duyệt yêu cầu hoàn tiền." } } as never);

    render(<AdminRefundsPage />, { wrapper: QueryWrapper });
    await screen.findByText("Khách trả một phần");

    const row = screen.getByTestId("refund-row-1");
    fireEvent.click(within(row).getByRole("button", { name: "Duyệt" }));

    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith("/admin/refunds/1/approve", undefined, { headers: { "X-Tenant-Id": "shop-a" } }),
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
      }, { headers: { "X-Tenant-Id": "shop-a" } }),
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
      }, { headers: { "X-Tenant-Id": "shop-a" } }),
    );
  });

  it("approves the selected refund id rather than another row", async () => {
    mockGet();
    vi.mocked(api.post).mockResolvedValue({ data: { message: "Đã duyệt yêu cầu hoàn tiền." } } as never);

    render(<AdminRefundsPage />, { wrapper: QueryWrapper });
    await screen.findByText("Lỗi hàng");

    const row = screen.getByTestId("refund-row-2");
    fireEvent.click(within(row).getByRole("button", { name: "Duyệt" }));

    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith("/admin/refunds/2/approve", undefined, { headers: { "X-Tenant-Id": "shop-a" } }),
    );
    expect(api.post).toHaveBeenCalledTimes(1);
    expect(api.post).not.toHaveBeenCalledWith("/admin/refunds/1/approve", undefined, { headers: { "X-Tenant-Id": "shop-a" } });
  });

  it("removes legacy mutating actions from after-sales-linked refunds and links to after-sales search", async () => {
    const linkedPending = {
      id: 10,
      order_id: 20,
      order_number: "ORD-20",
      amount_dong: 70000,
      reason: "Từ đổi trả",
      status: "pending",
      after_sale_request_id: 55,
    };
    const linkedApproved = {
      id: 11,
      order_id: 21,
      order_number: "ORD-21",
      amount_dong: 80000,
      reason: "Đã duyệt từ đổi trả",
      status: "approved",
      after_sale_request_id: 56,
    };
    const legacyPending = {
      id: 12,
      order_id: 22,
      order_number: "ORD-22",
      amount_dong: 30000,
      reason: "Hoàn thủ công",
      status: "pending",
      after_sale_request_id: null,
    };
    vi.mocked(api.get).mockResolvedValue({
      data: {
        data: [linkedPending, linkedApproved, legacyPending],
        meta: { current_page: 1, last_page: 1, per_page: 15, total: 3 },
      },
    } as never);

    render(<AdminRefundsPage />, { wrapper: QueryWrapper });
    await screen.findByText("Từ đổi trả");

    for (const [id, orderId, reason] of [
      [10, 20, "Từ đổi trả"],
      [11, 21, "Đã duyệt từ đổi trả"],
    ] as const) {
      const row = screen.getByTestId(`refund-row-${id}`);
      expect(within(row).getByText("Từ đổi trả / hoàn tiền")).toBeTruthy();
      expect(within(row).getByText(reason)).toBeTruthy();
      expect(within(row).queryByRole("button", { name: "Duyệt" })).toBeNull();
      expect(within(row).queryByRole("button", { name: "Từ chối" })).toBeNull();
      expect(within(row).queryByRole("button", { name: "Xác nhận đã hoàn" })).toBeNull();
      const link = within(row).getByRole("link", { name: "Xem yêu cầu đổi trả" });
      expect(link.getAttribute("href")).toBe(
        `/admin/after-sales?order_id=${orderId}`,
      );
    }

    const legacyRow = screen.getByTestId("refund-row-12");
    expect(within(legacyRow).getByRole("button", { name: "Duyệt" })).toBeTruthy();
    expect(within(legacyRow).getByRole("button", { name: "Từ chối" })).toBeTruthy();
    expect(within(legacyRow).queryByRole("link", { name: "Xem yêu cầu đổi trả" })).toBeNull();

    vi.mocked(api.post).mockResolvedValue({ data: { message: "Đã duyệt." } } as never);
    fireEvent.click(within(legacyRow).getByRole("button", { name: "Duyệt" }));
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith("/admin/refunds/12/approve", undefined, { headers: { "X-Tenant-Id": "shop-a" } }),
    );
    expect(api.post).toHaveBeenCalledTimes(1);
  });

  it("cancels reject and confirm dialogs without posting or closing changes", async () => {
    mockGet();

    render(<AdminRefundsPage />, { wrapper: QueryWrapper });
    await screen.findByText("Lỗi hàng");

    const rejectRow = screen.getByTestId("refund-row-2");
    fireEvent.click(within(rejectRow).getByRole("button", { name: "Từ chối" }));
    const rejectDialog = await screen.findByRole("dialog");
    fireEvent.change(within(rejectDialog).getByLabelText("Lý do từ chối"), {
      target: { value: "Chưa gửi" },
    });
    fireEvent.click(within(rejectDialog).getByRole("button", { name: "Hủy" }));

    expect(api.post).not.toHaveBeenCalled();
    expect(screen.queryByRole("dialog")).toBeNull();

    const confirmRow = screen.getByTestId("refund-row-3");
    fireEvent.click(within(confirmRow).getByRole("button", { name: "Xác nhận đã hoàn" }));
    const confirmDialog = await screen.findByRole("dialog");
    fireEvent.change(within(confirmDialog).getByLabelText("Mã chứng từ hoàn tiền"), {
      target: { value: "BANK-DRAFT" },
    });
    fireEvent.change(within(confirmDialog).getByLabelText("Ghi chú chứng từ"), {
      target: { value: "Chưa xác nhận" },
    });
    fireEvent.click(within(confirmDialog).getByRole("button", { name: "Hủy" }));

    expect(api.post).not.toHaveBeenCalled();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("keeps rejection values when the server rejects and retries successfully", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    mockGet();
    vi.mocked(api.post)
      .mockRejectedValueOnce({
        response: {
          status: 422,
          data: { errors: { reason: ["Lý do bị từ chối bởi máy chủ."] } },
        },
      })
      .mockResolvedValueOnce({ data: { message: "Đã từ chối." } } as never);

    render(<AdminRefundsPage />, { wrapper: QueryWrapper });
    await screen.findByText("Lỗi hàng");

    const row = screen.getByTestId("refund-row-2");
    fireEvent.click(within(row).getByRole("button", { name: "Từ chối" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText("Lý do từ chối"), {
      target: { value: "Thiếu chứng từ gốc" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Từ chối" }));

    expect(
      await within(dialog).findByText("Lý do bị từ chối bởi máy chủ."),
    ).toBeTruthy();
    expect(api.post).toHaveBeenCalledTimes(1);
    expect(
      (within(dialog).getByLabelText("Lý do từ chối") as HTMLTextAreaElement).value,
    ).toBe("Thiếu chứng từ gốc");
    expect(screen.getByRole("dialog")).toBeTruthy();
    expect(
      (within(dialog).getByRole("button", { name: "Từ chối" }) as HTMLButtonElement)
        .disabled,
    ).toBe(false);

    fireEvent.click(within(dialog).getByRole("button", { name: "Từ chối" }));

    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(2));
    expect(api.post).toHaveBeenLastCalledWith("/admin/refunds/2/reject", {
      reason: "Thiếu chứng từ gốc",
    }, { headers: { "X-Tenant-Id": "shop-a" } });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("keeps confirmation values when the server rejects and keeps the dialog open", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    mockGet();
    vi.mocked(api.post).mockRejectedValueOnce({
      response: {
        status: 422,
        data: { errors: { proof_note: ["Thiếu chứng từ ngân hàng."] } },
      },
    });

    render(<AdminRefundsPage />, { wrapper: QueryWrapper });
    await screen.findByText("Hoàn toàn bộ");

    const row = screen.getByTestId("refund-row-3");
    fireEvent.click(within(row).getByRole("button", { name: "Xác nhận đã hoàn" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText("Mã chứng từ hoàn tiền"), {
      target: { value: "BANK-ERR" },
    });
    fireEvent.change(within(dialog).getByLabelText("Ghi chú chứng từ"), {
      target: { value: "Đã chuyển khoản một phần" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Xác nhận đã hoàn" }));

    expect(await within(dialog).findByText("Thiếu chứng từ ngân hàng.")).toBeTruthy();
    expect(api.post).toHaveBeenCalledWith("/admin/refunds/3/confirm", {
      reference: "BANK-ERR",
      proof_note: "Đã chuyển khoản một phần",
    }, { headers: { "X-Tenant-Id": "shop-a" } });
    expect(screen.getByRole("dialog")).toBeTruthy();
    expect(
      (within(dialog).getByLabelText("Mã chứng từ hoàn tiền") as HTMLInputElement).value,
    ).toBe("BANK-ERR");
    expect(
      (within(dialog).getByLabelText("Ghi chú chứng từ") as HTMLTextAreaElement).value,
    ).toBe("Đã chuyển khoản một phần");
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
  it.each(["pending", "approved"])("keeps cancellation refunds as a non-rejectable obligation (%s)", status => {
    render(<RefundRequestRow row={{ id: 10, order_id: 42, order_number: "ORD-CANCEL", amount_dong: 120000, status, is_cancellation_refund: true }} isOwner={true} busyId={null} onApprove={vi.fn()} onAction={vi.fn()} />);
    expect(screen.getByText("Nghĩa vụ hoàn tiền do hủy đơn")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Đơn ORD-CANCEL" }).getAttribute("href")).toBe("/admin/orders/42");
    expect(screen.queryByRole("button", { name: "Từ chối" })).toBeNull();
    expect(screen.getByRole("button", { name: status === "pending" ? "Duyệt" : "Xác nhận đã hoàn" })).toBeTruthy();
  });
  const recipientRefund = {
    id: 99, order_id: 42, order_number: "ORD-CANCEL", amount_dong: 120000,
    status: "pending", is_cancellation_refund: true,
    recipient_required: true, recipient_submitted: true,
  };

  const fakeRecipient = {
    bank_name: "Test Bank",
    bank_account_number: "0000000000012345",
    bank_account_holder: "TEST RECIPIENT",
    submitted_at: "2026-12-01T11:00:00Z",
  };

  function mockRecipientDetail(submitted = true, status = "pending") {
    vi.mocked(api.get).mockImplementation(async (url: string) => {
      if (url === "/admin/refunds") return { data: { data: [{
        ...recipientRefund, recipient_submitted: submitted, status,
      }] } } as never;
      if (url === "/admin/refunds/99/recipient") return { data: { data: fakeRecipient } } as never;
      throw new Error(`Unexpected GET ${url}`);
    });
  }

  it.each(["pending", "approved"])("blocks actions until the required recipient is supplied (%s)", async status => {
    mockRecipientDetail(false, status);
    render(<AdminRefundsPage />, { wrapper: QueryWrapper });
    const row = await screen.findByTestId("refund-row-99");
    expect(within(row).getByText("Chờ khách cung cấp thông tin nhận tiền")).toBeTruthy();
    const action = within(row).getByRole("button", { name: status === "pending" ? "Duyệt" : "Xác nhận đã hoàn" }) as HTMLButtonElement;
    expect(action.disabled).toBe(true);
    fireEvent.click(action);
    expect(api.post).not.toHaveBeenCalled();
    expect(within(row).getByRole("link", { name: "Xem hồ sơ hoàn tiền" }).getAttribute("href")).toBe("/admin/payments/refunds?refund_id=99&tenant=shop-a");
    expect(screen.queryByRole("button", { name: "Xem thông tin nhận tiền" })).toBeNull();
    expect(vi.mocked(api.get).mock.calls.some(([url]) => url.endsWith("/recipient"))).toBe(false);
  });

  it("shows full recipient only in the exact detail after an explicit owner request and clears on hiding", async () => {
    mockRecipientDetail();
    const view = render(<AdminRefundsPage />, { wrapper: QueryWrapper });
    await screen.findByText("Đã có thông tin nhận tiền");
    expect(screen.queryByText(fakeRecipient.bank_account_number)).toBeNull();
    expect(screen.queryByRole("button", { name: "Xem thông tin nhận tiền" })).toBeNull();

    navigation.search = "refund_id=99&tenant=shop-a";
    view.rerender(<AdminRefundsPage />);
    const reveal = await screen.findByRole("button", { name: "Xem thông tin nhận tiền" });
    expect(vi.mocked(api.get).mock.calls.some(([url]) => url.endsWith("/recipient"))).toBe(false);
    fireEvent.click(reveal);
    expect(await screen.findByText(fakeRecipient.bank_account_number)).toBeTruthy();
    expect(screen.getByText(fakeRecipient.bank_account_holder)).toBeTruthy();
    expect(api.get).toHaveBeenCalledWith("/admin/refunds/99/recipient", expect.objectContaining({
      headers: { "X-Tenant-Id": "shop-a" }, signal: expect.any(AbortSignal),
    }));
    fireEvent.click(screen.getByRole("button", { name: "Ẩn thông tin nhận tiền" }));
    expect(screen.queryByText(fakeRecipient.bank_account_number)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Xem thông tin nhận tiền" }));
    await screen.findByText(fakeRecipient.bank_account_number);
    expect(vi.mocked(api.get).mock.calls.filter(([url]) => url.endsWith("/recipient"))).toHaveLength(2);

    accessState.role = "staff";
    view.rerender(<AdminRefundsPage />);
    expect(screen.queryByText(fakeRecipient.bank_account_number)).toBeNull();
    expect(screen.queryByRole("button", { name: "Xem thông tin nhận tiền" })).toBeNull();
  });

  it("clears a pending recipient view on approval and requires a fresh reveal", async () => {
    navigation.search = "refund_id=99&tenant=shop-a";
    mockRecipientDetail();
    vi.mocked(api.post).mockImplementation(async () => {
      mockRecipientDetail(true, "approved");
      return { data: { message: "Đã duyệt" } } as never;
    });
    render(<AdminRefundsPage />, { wrapper: QueryWrapper });
    fireEvent.click(await screen.findByRole("button", { name: "Xem thông tin nhận tiền" }));
    await screen.findByText(fakeRecipient.bank_account_number);
    fireEvent.click(screen.getByRole("button", { name: "Duyệt" }));
    await screen.findByRole("button", { name: "Xem thông tin nhận tiền" });
    expect(screen.queryByText(fakeRecipient.bank_account_number)).toBeNull();
    expect(vi.mocked(api.get).mock.calls.filter(([url]) => url.endsWith("/recipient"))).toHaveLength(1);
  });

  it("drops in-flight recipient responses when the merchant changes store", async () => {
    navigation.search = "refund_id=99&tenant=shop-a";
    mockRecipientDetail();
    let resolveRecipient: (value: unknown) => void = () => {};
    let signal: AbortSignal | undefined;
    vi.mocked(api.get).mockImplementation(async (url, config) => {
      if (url === "/admin/refunds") return { data: { data: [recipientRefund] } } as never;
      signal = config?.signal as AbortSignal;
      return new Promise(resolve => { resolveRecipient = resolve; }) as never;
    });
    const view = render(<AdminRefundsPage />, { wrapper: QueryWrapper });
    fireEvent.click(await screen.findByRole("button", { name: "Xem thông tin nhận tiền" }));
    accessState.tenantId = "shop-b";
    view.rerender(<AdminRefundsPage />);
    expect(signal?.aborted).toBe(true);
    await act(async () => resolveRecipient({ data: { data: fakeRecipient } }));
    expect(screen.queryByText(fakeRecipient.bank_account_number)).toBeNull();
  });

  it.each([undefined, 12])("offers owner resend only for eligible refund rows with after-sale id %s", linked => {
    const onResend = vi.fn();
    const row = { id: 7, status: "pending", can_resend_recipient_link: true, after_sale_request_id: linked };
    const props = { row, isOwner: true, busyId: null, onApprove: vi.fn(), onAction: vi.fn(), onResend };
    const { rerender } = render(<RefundRequestRow {...props} />);
    fireEvent.click(screen.getByRole("button", { name: "Gửi lại email nhận hoàn tiền" }));
    expect(onResend).toHaveBeenCalledWith(row);
    rerender(<RefundRequestRow {...props} isOwner={false} />);
    expect(screen.queryByRole("button", { name: "Gửi lại email nhận hoàn tiền" })).toBeNull();
    rerender(<RefundRequestRow {...props} row={{ ...row, can_resend_recipient_link: false }} />);
    expect(screen.queryByRole("button", { name: "Gửi lại email nhận hoàn tiền" })).toBeNull();
  });
});

it("closes a stale action dialog when the merchant changes the displayed shop", async () => {
    mockGet();
    const { rerender } = render(<AdminRefundsPage />, { wrapper: QueryWrapper });
    await screen.findByTestId("refund-row-2");
    fireEvent.click(within(screen.getByTestId("refund-row-2")).getByRole("button", { name: "Từ chối" }));
    await screen.findByRole("dialog");
    accessState.switchingStoreId = "shop-b";
    rerender(<AdminRefundsPage />);
    expect(screen.queryByRole("dialog")).toBeNull();
    accessState.tenantId = "shop-b";
    accessState.switchingStoreId = null;
    rerender(<AdminRefundsPage />);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(api.post).not.toHaveBeenCalled();
});
