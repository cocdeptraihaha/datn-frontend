import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import api from "@/lib/api";
import OrderRefundPanel from "@/components/admin/OrderRefundPanel";
import { QueryWrapper } from "../../support/test-utils";

const accessState = vi.hoisted(() => ({
  role: "owner" as string | null,
  tenantId: "shop-a" as string | null,
  loading: false,
  permissions: ["*"] as string[],
}));

vi.mock("@/components/admin/AdminAccessProvider", async () =>
  (await import("../../support/test-mocks")).createPermissionsAccessMockModule(accessState),
);
vi.mock("next/link", async () =>
  (await import("../../support/test-mocks")).createLinkMockModule(),
);
vi.mock("@/lib/api", async () =>
  (await import("../../support/test-mocks")).createApiMockModule(["post"]),
);
vi.mock("sonner", async () =>
  (await import("../../support/test-mocks")).createSonnerMockModule(["success", "error"]),
);

const baseOrder = {
  id: 11,
  order_number: "ORD-11",
  financial_status: "paid",
  grand_total: 360000,
  returns: [{ id: 5, reason: "Lỗi kéo khóa" }],
  refunds: [] as Array<Record<string, unknown>>,
};

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.mocked(api.post).mockReset();
});

beforeEach(() => {
  accessState.role = "owner";
  accessState.tenantId = "shop-a";
  accessState.loading = false;
  accessState.permissions = ["*"];
});

describe("OrderRefundPanel", () => {
  it("hides linked after-sales refunds and empty panels so they are not duplicated", () => {
    const { container, rerender } = render(
      <QueryWrapper>
        <OrderRefundPanel
          order={{
            ...baseOrder,
            refunds: [
              {
                id: 3,
                amount_dong: 100000,
                reason: "Khách trả một phần",
                status: "approved",
                after_sale_request_id: 77,
              },
            ],
          }}
        />
      </QueryWrapper>,
    );

    expect(container.firstChild).toBeNull();
    expect(screen.queryByText("Hoàn tiền thủ công")).toBeNull();
    expect(
      screen.queryByRole("link", { name: /Đổi trả \/ Hoàn tiền/ }),
    ).toBeNull();

    rerender(
      <QueryWrapper>
        <OrderRefundPanel order={{ ...baseOrder, refunds: [] }} />
      </QueryWrapper>,
    );
    expect(container.firstChild).toBeNull();
  });

  it("keeps unlinked legacy refunds visible with owner action controls and no fuzzy after-sales link", async () => {
    const onChanged = vi.fn();
    vi.mocked(api.post).mockResolvedValue({
      data: { message: "Đã duyệt yêu cầu hoàn tiền." },
    } as never);

    render(
      <QueryWrapper>
        <OrderRefundPanel
          order={{
            ...baseOrder,
            refunds: [
              {
                id: 4,
                amount_dong: 50000,
                reason: "Hoàn thủ công",
                status: "pending",
                after_sale_request_id: null,
              },
            ],
          }}
          onChanged={onChanged}
        />
      </QueryWrapper>,
    );

    expect(screen.getByText("Hoàn tiền thủ công")).toBeTruthy();
    expect(screen.getByText("Hoàn thủ công")).toBeTruthy();
    expect(screen.getByText("Chờ duyệt")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Mở hồ sơ hoàn tiền #4" }).getAttribute("href")).toBe(
      "/admin/payments/refunds?refund_id=4&tenant=shop-a",
    );
    expect(screen.queryByRole("button", { name: "Yêu cầu hoàn tiền" })).toBeNull();
    expect(screen.queryByRole("link", { name: /Xem yêu cầu đổi trả/ })).toBeNull();
    expect(
      screen.queryByRole("link", { name: /Đổi trả \/ Hoàn tiền/ }),
    ).toBeNull();

    const row = screen.getByTestId("refund-row-4");
    fireEvent.click(within(row).getByRole("button", { name: "Duyệt" }));
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith("/admin/refunds/4/approve", undefined, { headers: { "X-Tenant-Id": "shop-a" } }),
    );
    expect(onChanged).toHaveBeenCalled();
  });

  it("rejects an unlinked legacy refund with the trimmed reason and refreshes", async () => {
    const onChanged = vi.fn();
    vi.mocked(api.post).mockResolvedValue({
      data: { message: "Đã từ chối." },
    } as never);

    render(
      <QueryWrapper>
        <OrderRefundPanel
          order={{
            ...baseOrder,
            refunds: [
              {
                id: 5,
                amount_dong: 50000,
                reason: "Hoàn thủ công",
                status: "approved",
                after_sale_request_id: null,
              },
            ],
          }}
          onChanged={onChanged}
        />
      </QueryWrapper>,
    );

    const row = screen.getByTestId("refund-row-5");
    expect(within(row).getByRole("button", { name: "Xác nhận đã hoàn" })).toBeTruthy();
    fireEvent.click(within(row).getByRole("button", { name: "Từ chối" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText("Lý do từ chối"), {
      target: { value: "  Thiếu chứng từ  " },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Từ chối" }));

    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith("/admin/refunds/5/reject", {
        reason: "Thiếu chứng từ",
      }, { headers: { "X-Tenant-Id": "shop-a" } }),
    );
    expect(onChanged).toHaveBeenCalled();
  });

  it("hides owner actions from non-owner members and hides the panel without orders.view", () => {
    accessState.role = "staff";
    const { rerender, container } = render(
      <QueryWrapper>
        <OrderRefundPanel
          order={{
            ...baseOrder,
            refunds: [
              {
                id: 4,
                amount_dong: 50000,
                reason: "Hoàn thủ công",
                status: "pending",
                after_sale_request_id: null,
              },
            ],
          }}
        />
      </QueryWrapper>,
    );
    expect(screen.getByText("Hoàn thủ công")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Duyệt" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Từ chối" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Xác nhận đã hoàn" })).toBeNull();

    accessState.permissions = ["returns.view"];
    rerender(
      <QueryWrapper>
        <OrderRefundPanel
          order={{
            ...baseOrder,
            refunds: [{ id: 3, amount_dong: 100000, after_sale_request_id: 77 }],
          }}
        />
      </QueryWrapper>,
    );
    expect(container.firstChild).toBeNull();
  });
});
