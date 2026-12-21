import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { CanceledError } from "axios";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Mock } from "vitest";
import customerApi from "@/lib/customerApi";
import { QueryWrapper } from "../../support/test-utils";
import { PaymentNoticesPanel } from "@/components/storefront/PaymentNoticesPanel";

vi.mock("@/lib/customerApi", () => ({
  default: { get: vi.fn() },
}));

const getRequest = customerApi.get as unknown as Mock;

describe("PaymentNoticesPanel", () => {
  beforeEach(() => {
    getRequest.mockReset();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("loads and renders payment notices from /customer/payment-notices", async () => {
    getRequest.mockResolvedValue({
      data: {
        data: [
          {
            id: 1,
            order_id: 5,
            event: "paid",
            reference: "REF-1",
            message: "Thanh toán cho đơn ORD-1 đã được xác nhận.",
            order_number: "ORD-1",
            amount_dong: 240000,
            created_at: "2026-12-18T10:00:00Z",
            read_at: null,
            is_read: false,
          },
        ],
      },
    });

    render(
      <QueryWrapper>
        <PaymentNoticesPanel tenantKey="shop-a" customerId={9} accountId={1} />
      </QueryWrapper>,
    );

    expect(await screen.findByText("Thanh toán thành công")).toBeTruthy();
    expect(
      screen.getByText("Thanh toán cho đơn ORD-1 đã được xác nhận."),
    ).toBeTruthy();
    expect(screen.getByText("ORD-1")).toBeTruthy();
    expect(screen.getByText("Mới")).toBeTruthy();
    expect(screen.getByText(/240\.000/)).toBeTruthy();
    expect(getRequest).toHaveBeenCalledWith(
      "/customer/payment-notices",
      expect.objectContaining({ signal: expect.anything() }),
    );
  });

  it("shows an empty state when there are no notices", async () => {
    getRequest.mockResolvedValue({ data: { data: [] } });

    render(
      <QueryWrapper>
        <PaymentNoticesPanel tenantKey="shop-a" customerId={9} accountId={1} />
      </QueryWrapper>,
    );

    expect(
      await screen.findByText("Chưa có thông báo thanh toán nào"),
    ).toBeTruthy();
  });

  it("surfaces a sanitized logged error with a working retry", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    getRequest
      .mockRejectedValueOnce({
        response: { status: 500, data: {} },
        config: { headers: { Authorization: "Bearer secret-token" } },
      })
      .mockResolvedValueOnce({
        data: { data: [{ id: 2, event: "refunded", title: "Đã hoàn tiền" }] },
      });

    render(
      <QueryWrapper>
        <PaymentNoticesPanel tenantKey="shop-a" customerId={9} accountId={1} />
      </QueryWrapper>,
    );

    expect(await screen.findByText("Không thể tải thông báo thanh toán")).toBeTruthy();
    expect(errorSpy).toHaveBeenCalledWith(
      "customer payment notices load failed",
      "status 500",
    );
    expect(JSON.stringify(errorSpy.mock.calls)).not.toContain("secret-token");
    fireEvent.click(screen.getByRole("button", { name: "Thử lại" }));

    await waitFor(() => expect(getRequest).toHaveBeenCalledTimes(2));
    expect(await screen.findByText("Đã hoàn tiền")).toBeTruthy();
  });

  it("refetches with a new customer/account scope instead of showing the previous account's notices", async () => {
    getRequest
      .mockResolvedValueOnce({
        data: { data: [{ id: 1, event: "paid", order_number: "ORD-MINE" }] },
      })
      .mockResolvedValueOnce({
        data: { data: [{ id: 2, event: "refunded", order_number: "ORD-OTHER" }] },
      });

    const { rerender } = render(
      <QueryWrapper>
        <PaymentNoticesPanel tenantKey="shop-a" customerId={9} accountId={1} />
      </QueryWrapper>,
    );
    expect(await screen.findByText("ORD-MINE")).toBeTruthy();

    rerender(
      <QueryWrapper>
        <PaymentNoticesPanel tenantKey="shop-a" customerId={10} accountId={2} />
      </QueryWrapper>,
    );

    expect(await screen.findByText("ORD-OTHER")).toBeTruthy();
    expect(screen.queryByText("ORD-MINE")).toBeNull();
    expect(screen.getByText("Đã hoàn tiền")).toBeTruthy();
    expect(getRequest).toHaveBeenCalledTimes(2);
  });

  it("keeps expected Axios cancellations silent while genuine errors still surface", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    getRequest
      .mockRejectedValueOnce(new CanceledError())
      .mockRejectedValueOnce({ response: { status: 503, data: {} } });

    render(
      <QueryWrapper>
        <PaymentNoticesPanel tenantKey="shop-a" customerId={9} accountId={1} />
      </QueryWrapper>,
    );

    expect(await screen.findByText("Không thể tải thông báo thanh toán")).toBeTruthy();
    expect(errorSpy).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Thử lại" }));

    await waitFor(() =>
      expect(errorSpy).toHaveBeenCalledWith(
        "customer payment notices load failed",
        "status 503",
      ),
    );
  });
});
