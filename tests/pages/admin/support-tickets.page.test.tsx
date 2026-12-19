import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import api from "@/lib/api";
import { QueryWrapper } from "../../support/test-utils";
import AdminSupportTicketsPage from "@/app/(app)/admin/support-tickets/page";

vi.mock("@/lib/api", async () =>
  (await import("../../support/test-mocks")).createApiMockModule(["get", "post"]),
);
vi.mock("@/components/admin/AdminAccessProvider", () => ({
  useAdminAccess: () => ({ can: (permission: string) => permission === "orders.view", loading: false }),
}));
vi.mock("sonner", async () =>
  (await import("../../support/test-mocks")).createSonnerMockModule(["error", "success"]),
);

afterEach(cleanup);

describe("AdminSupportTicketsPage", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(api.get).mockResolvedValue({
      data: {
        data: [
          {
            id: 1,
            subject: "Đơn hàng chưa xác nhận",
            status: "open",
            priority: "high",
            messages: [{ id: 1, body: "Nội dung" }],
            last_reply_at: "2026-12-17T09:00:00Z",
          },
        ],
      },
    });
  });

  it("lists tickets and posts a new ticket from the merchant form", async () => {
    vi.mocked(api.post).mockResolvedValue({ data: { data: {} } });

    render(<AdminSupportTicketsPage />, { wrapper: QueryWrapper });

    expect(await screen.findByText("Đơn hàng chưa xác nhận")).toBeTruthy();
    fireEvent.change(screen.getByLabelText(/Tiêu đề/), { target: { value: "Lỗi thanh toán QR" } });
    fireEvent.change(screen.getByLabelText(/Nội dung mô tả/), { target: { value: "Khách chuyển khoản chưa ghi nhận" } });
    fireEvent.change(screen.getByLabelText(/Ưu tiên/), { target: { value: "urgent" } });
    fireEvent.click(screen.getByRole("button", { name: /Gửi yêu cầu/ }));

    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    expect(api.post).toHaveBeenCalledWith("/admin/support-tickets", {
      subject: "Lỗi thanh toán QR",
      body: "Khách chuyển khoản chưa ghi nhận",
      category: undefined,
      priority: "urgent",
    });
  });

  it("blocks an empty ticket client-side and never posts", async () => {
    render(<AdminSupportTicketsPage />, { wrapper: QueryWrapper });
    await screen.findByText("Đơn hàng chưa xác nhận");

    fireEvent.click(screen.getByRole("button", { name: /Gửi yêu cầu/ }));

    expect((await screen.findAllByText("Vui lòng nhập tiêu đề yêu cầu.")).length).toBeGreaterThan(0);
    expect(api.post).not.toHaveBeenCalled();
  });
});
