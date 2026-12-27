import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import api from "@/lib/api";
import { QueryWrapper } from "../../support/test-utils";
import BillingOperationsSection from "@/components/superadmin/BillingOperationsSection";

vi.mock("@/lib/api", () => ({
  default: { get: vi.fn(), post: vi.fn() },
}));

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

const renderSection = (canManage = true) =>
  render(
    <QueryWrapper>
      <BillingOperationsSection canManage={canManage} />
    </QueryWrapper>,
  );

afterEach(cleanup);

describe("BillingOperationsSection", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(api.get).mockResolvedValue({
      data: {
        data: [
          {
            id: 11,
            platform_invoice_id: 5,
            tenant_id: "shop-a",
            provider: "sepay_sandbox",
            event_id: "evt-underpaid",
            invoice_reference: "INV-5",
            issue: "underpaid",
            expected_amount: "250000.00",
            received_amount: "200000.00",
            status: "open",
            created_at: "2026-12-17T08:00:00Z",
          },
        ],
      },
    } as never);
  });

  it("lists reconciliation cases from the backend endpoint", async () => {
    renderSection(false);

    expect(await screen.findByText("underpaid")).toBeTruthy();
    expect(screen.getByText(/Hóa đơn #5/)).toBeTruthy();
    expect(screen.getByText(/Shop shop-a/)).toBeTruthy();
    expect(api.get).toHaveBeenCalledWith("/superadmin/billing/reconciliation", {
      params: undefined,
    });
  });

  it("hides the sandbox event button for viewers without billing.manage", async () => {
    renderSection(false);
    await screen.findByText("underpaid");

    expect(screen.queryByRole("button", { name: /Gửi sự kiện thử nghiệm/ })).toBeNull();
  });

  it("submits a sandbox event and shows the backend outcome", async () => {
    vi.mocked(api.post).mockResolvedValue({
      data: { data: { outcome: "processed", event: { id: 1 } } },
    } as never);

    renderSection(true);
    await screen.findByText("underpaid");

    fireEvent.click(screen.getByRole("button", { name: "Gửi sự kiện thử nghiệm" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.change(dialog.querySelector("#sandbox-event-invoice") as HTMLInputElement, {
      target: { value: "5" },
    });
    fireEvent.change(dialog.querySelector("#sandbox-event-reference") as HTMLInputElement, {
      target: { value: "INV-5" },
    });
    fireEvent.change(dialog.querySelector("#sandbox-event-amount") as HTMLInputElement, {
      target: { value: "250000" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Gửi sự kiện thử nghiệm" }));

    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    expect(api.post).toHaveBeenCalledWith("/superadmin/billing/sepay-sandbox/events", {
      event_id: expect.any(String),
      type: "invoice.paid",
      payload: {
        amount: "250000",
        environment: "sandbox",
        invoice_id: 5,
        reference: "INV-5",
      },
    });
    expect(await within(dialog).findByText("Đã xử lý thành công")).toBeTruthy();
  });

  it("validates amount and invoice reference before posting", async () => {
    renderSection(true);
    await screen.findByText("underpaid");

    fireEvent.click(screen.getByRole("button", { name: "Gửi sự kiện thử nghiệm" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Gửi sự kiện thử nghiệm" }));

    expect(await within(dialog).findByText("Cần nhập mã hóa đơn hoặc mã tham chiếu.")).toBeTruthy();
    expect(within(dialog).getByText("Số tiền phải là số lớn hơn 0.")).toBeTruthy();
    expect(api.post).not.toHaveBeenCalled();
  });
});
