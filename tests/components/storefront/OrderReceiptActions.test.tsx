import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Mock } from "vitest";
import customerApi from "@/lib/customerApi";
import type { CustomerHistoryOrder } from "@/features/customer-orders/queries";
import { OrderReceiptActions } from "@/components/storefront/OrderReceiptActions";

vi.mock("@/lib/customerApi", () => ({
  default: { get: vi.fn(), post: vi.fn() },
}));

const getRequest = customerApi.get as unknown as Mock;

const order = (overrides: Partial<CustomerHistoryOrder> = {}): CustomerHistoryOrder => ({
  id: 123,
  order_number: "ORD-123",
  status: "completed",
  financial_status: "paid",
  fulfillment_status: "delivered",
  grand_total: 250000,
  created_at: "2026-12-18T10:00:00Z",
  items: [{ id: 1, product_name: "Trà", quantity: 1, total: 250000 }],
  ...overrides,
});

describe("OrderReceiptActions", () => {
  let createObjectURL: Mock;
  let revokeObjectURL: Mock;
  let clickedDownload: string | null;

  beforeEach(() => {
    getRequest.mockReset();
    createObjectURL = vi.fn(() => "blob:receipt-mock");
    revokeObjectURL = vi.fn();
    clickedDownload = null;
    Object.defineProperty(URL, "createObjectURL", {
      configurable: true,
      value: createObjectURL,
    });
    Object.defineProperty(URL, "revokeObjectURL", {
      configurable: true,
      value: revokeObjectURL,
    });
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      clickedDownload = this.download;
    });
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("offers no receipt download for unpaid orders", () => {
    const { container } = render(
      <OrderReceiptActions order={order({ financial_status: "pending" })} />,
    );

    expect(container.innerHTML).toBe("");
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("downloads the authenticated A4 PDF blob without putting the token in the URL", async () => {
    getRequest.mockResolvedValue({
      data: new Blob(["pdf"], { type: "application/pdf" }),
    });

    render(<OrderReceiptActions order={order()} />);

    fireEvent.click(screen.getByRole("button", { name: "Tải biên nhận A4" }));

    await waitFor(() =>
      expect(getRequest).toHaveBeenCalledWith("/customer/orders/123/receipt", {
        params: { format: "A4" },
        responseType: "blob",
      }),
    );
    expect(getRequest.mock.calls[0][0]).not.toContain("token");
    expect(createObjectURL).toHaveBeenCalledWith(expect.any(Blob));
    expect(clickedDownload).toBe("bien-nhan-ORD-123-A4.pdf");
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:receipt-mock");
  });

  it("requests the K80 format and surfaces a sanitized logged retryable error", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    getRequest
      .mockRejectedValueOnce({
        response: { status: 500, data: {} },
        config: { headers: { Authorization: "Bearer secret-token" } },
      })
      .mockResolvedValueOnce({
        data: new Blob(["k80"], { type: "application/pdf" }),
      });

    render(<OrderReceiptActions order={order()} />);

    fireEvent.click(screen.getByRole("button", { name: "Tải biên nhận K80" }));

    expect(
      await screen.findByText("Không thể tải biên nhận. Vui lòng thử lại."),
    ).toBeTruthy();
    expect(errorSpy).toHaveBeenCalledWith(
      "customer receipt download failed",
      "status 500",
    );
    expect(JSON.stringify(errorSpy.mock.calls)).not.toContain("secret-token");
    expect(getRequest).toHaveBeenCalledWith("/customer/orders/123/receipt", {
      params: { format: "K80" },
      responseType: "blob",
    });

    fireEvent.click(screen.getByRole("button", { name: "Tải biên nhận K80" }));
    await waitFor(() => expect(getRequest).toHaveBeenCalledTimes(2));
    expect(clickedDownload).toBe("bien-nhan-ORD-123-K80.pdf");
  });
});
