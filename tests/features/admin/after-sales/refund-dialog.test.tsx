import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import api from "@/lib/api";
import { QueryWrapper } from "../../../support/test-utils";
import AfterSalesRefundDialog from "@/features/admin/after-sales/AfterSalesRefundDialog";
import type { AfterSalesRequestRow } from "@/features/admin/after-sales/types";

vi.mock("@/lib/api", async () =>
  (await import("../../../support/test-mocks")).createApiMockModule([
    "get",
    "post",
  ]),
);
vi.mock("sonner", async () =>
  (await import("../../../support/test-mocks")).createSonnerMockModule([
    "success",
    "error",
  ]),
);

const baseRequest = (overrides: Partial<AfterSalesRequestRow> = {}): AfterSalesRequestRow => ({
  id: 1,
  request_number: "YC-00001",
  order_id: 42,
  order_number: "ORD-42",
  customer_name: "Nguyễn A",
  type: "return_refund",
  status: "waiting_refund",
  reason_code: "defective",
  amount_mode: "computed",
  requested_amount_dong: 100000,
  approved_amount_dong: 100000,
  selected_paid_total_dong: 100000,
  bank_account: {
    bank_name: "ACB",
    account_number: "0123456789",
    account_holder: "NGUYEN VAN A",
    masked_account_number: "****6789",
  },
  transfer_instructions: {
    bank_name: "ACB",
    account_number: "0123456789",
    account_holder: "NGUYEN VAN A",
    amount_dong: 100000,
    transfer_content: "HOANTIEN YC00001",
  },
  items: [
    {
      order_item_id: 11,
      product_name: "Áo thun",
      variant_title: "Đen – L",
      quantity: 1,
      line_paid_dong: 100000,
    },
  ],
  evidence: [],
  allowed_actions: ["start_refund"],
  history: [],
  ...overrides,
});

const mockDetail = (row: AfterSalesRequestRow) =>
  vi.mocked(api.get).mockResolvedValue({ data: { data: row } } as never);

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.mocked(api.get).mockReset();
  vi.mocked(api.post).mockReset();
});

beforeEach(() => {
  vi.stubGlobal("URL", {
    ...URL,
    createObjectURL: vi.fn(() => "blob:proof"),
    revokeObjectURL: vi.fn(),
  });
});

describe("admin after-sales refund dialog", () => {
  it("starts a refund from waiting_refund and shows transfer instructions", async () => {
    const waiting = baseRequest();
    const transferring = baseRequest({
      status: "transferring",
      allowed_actions: ["confirm_refund", "report_refund_failure"],
    });
    mockDetail(waiting);
    vi.mocked(api.post).mockResolvedValue({ data: { data: transferring } } as never);
    vi.spyOn(window, "confirm").mockReturnValue(true);
    const onClose = vi.fn();

    render(
      <AfterSalesRefundDialog
        tenantId="shop-a"
        request={waiting}
        onClose={onClose}
        onChanged={vi.fn()}
      />,
      { wrapper: QueryWrapper },
    );

    const dialog = await screen.findByRole("dialog");
    expect(await within(dialog).findByText("****6789")).toBeTruthy();
    fireEvent.click(within(dialog).getByRole("button", { name: "Bắt đầu hoàn tiền" }));

    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith("/admin/after-sales/1/refund/start", undefined, { headers: { "X-Tenant-Id": "shop-a" } }),
    );
    expect(await within(dialog).findByText("HOANTIEN YC00001")).toBeTruthy();
    expect(within(dialog).getByText("0123456789")).toBeTruthy();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("keeps the original shop during a pending receipt upload and confirms with the contract payload", async () => {
    const row = baseRequest({
      status: "transferring",
      allowed_actions: ["confirm_refund", "report_refund_failure"],
    });
    mockDetail(row);
    vi.mocked(api.post).mockImplementation(async (url: string) => {
      if (url === "/admin/after-sales/evidence") {
        localStorage.setItem("tenant_id", "shop-b");
        return { data: { data: { id: 9, kind: "refund_receipt" } } } as never;
      }
      return { data: { data: { ...row, status: "completed" } } } as never;
    });
    const onClose = vi.fn();

    const { container } = render(
      <AfterSalesRefundDialog
        tenantId="shop-a"
        request={row}
        onClose={onClose}
        onChanged={vi.fn()}
      />,
      { wrapper: QueryWrapper },
    );

    const dialog = await screen.findByRole("dialog");
    await within(dialog).findByText("HOANTIEN YC00001");

    fireEvent.click(within(dialog).getByRole("button", { name: "Xác nhận đã hoàn tiền" }));
    expect(
      await within(dialog).findByText("Vui lòng nhập mã giao dịch ngân hàng."),
    ).toBeTruthy();

    fireEvent.change(within(dialog).getByLabelText("Mã giao dịch"), {
      target: { value: "TX-1" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Xác nhận đã hoàn tiền" }));
    expect(
      await within(dialog).findByText("Vui lòng tải chứng từ chuyển khoản."),
    ).toBeTruthy();

    const input = container.querySelector('input[type="file"]') as HTMLInputElement;
    Object.defineProperty(input, "files", {
      configurable: true,
      value: [new File(["a"], "receipt.png", { type: "image/png" })],
    });
    fireEvent.change(input);
    fireEvent.change(within(dialog).getByLabelText("Ghi chú"), {
      target: { value: "Đã chuyển" },
    });
    fireEvent.click(
      within(dialog).getByLabelText(
        "Tôi xác nhận đã chuyển đúng số tiền đến tài khoản nhận tiền của khách hàng.",
      ),
    );
    fireEvent.click(within(dialog).getByRole("button", { name: "Xác nhận đã hoàn tiền" }));

    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith(
        "/admin/after-sales/evidence",
        expect.any(FormData),
        expect.objectContaining({
          headers: expect.objectContaining({
            "Content-Type": "multipart/form-data",
            "X-Tenant-Id": "shop-a",
          }),
        }),
      ),
    );
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith("/admin/after-sales/1/refund/confirm", {
        bank_transaction_code: "TX-1",
        transfer_receipt_evidence_id: 9,
        note: "Đã chuyển",
        confirmed: true,
      }, { headers: { "X-Tenant-Id": "shop-a" } }),
    );
    expect(onClose).toHaveBeenCalled();
    localStorage.removeItem("tenant_id");
  });

  it("reports a failed transfer and an unknown outcome with the right payloads", async () => {
    const row = baseRequest({
      status: "transferring",
      allowed_actions: ["confirm_refund", "report_refund_failure"],
    });
    mockDetail(row);
    vi.mocked(api.post).mockImplementation(async (url: string, body: unknown) => {
      if (url === "/admin/after-sales/1/refund/failure") {
        const payload = body as { outcome: string };
        return {
          data: {
            data:
              payload.outcome === "unknown"
                ? { ...row, reconciliation_required: true }
                : { ...row, status: "waiting_refund" },
          },
        } as never;
      }
      throw new Error(`Unexpected POST ${url}`);
    });

    const { unmount } = render(
      <AfterSalesRefundDialog
        tenantId="shop-a"
        request={row}
        onClose={vi.fn()}
        onChanged={vi.fn()}
      />,
      { wrapper: QueryWrapper },
    );

    const dialog = await screen.findByRole("dialog");
    await within(dialog).findByText("HOANTIEN YC00001");
    fireEvent.click(within(dialog).getByRole("button", { name: "Chuyển khoản thất bại" }));
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Xác nhận chuyển khoản thất bại" }),
    );
    expect(await within(dialog).findByText("Vui lòng nhập lý do.")).toBeTruthy();

    fireEvent.change(within(dialog).getByLabelText("Lý do"), {
      target: { value: "Sai số tài khoản" },
    });
    fireEvent.click(
      within(dialog).getByLabelText("Tôi xác nhận thông tin chuyển khoản trên là đúng."),
    );
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Xác nhận chuyển khoản thất bại" }),
    );
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith("/admin/after-sales/1/refund/failure", {
        outcome: "failed",
        reason: "Sai số tài khoản",
        confirmed: true,
      }, { headers: { "X-Tenant-Id": "shop-a" } }),
    );
    unmount();

    mockDetail(row);
    render(
      <AfterSalesRefundDialog
        key="unknown-outcome"
        tenantId="shop-a"
        request={row}
        onClose={vi.fn()}
        onChanged={vi.fn()}
      />,
      { wrapper: QueryWrapper },
    );
    const secondDialog = await screen.findByRole("dialog");
    await within(secondDialog).findByText("HOANTIEN YC00001");
    fireEvent.click(within(secondDialog).getByRole("button", { name: "Chuyển khoản thất bại" }));
    fireEvent.click(
      within(secondDialog).getByLabelText("Chưa xác định được kết quả (cần đối soát)"),
    );
    fireEvent.change(within(secondDialog).getByLabelText("Lý do"), {
      target: { value: "Chưa thấy tiền về" },
    });
    fireEvent.click(
      within(secondDialog).getByLabelText("Tôi xác nhận thông tin chuyển khoản trên là đúng."),
    );
    fireEvent.click(
      within(secondDialog).getByRole("button", { name: "Ghi nhận cần đối soát" }),
    );
    await waitFor(() =>
      expect(api.post).toHaveBeenLastCalledWith(
        "/admin/after-sales/1/refund/failure",
        {
          outcome: "unknown",
          reason: "Chưa thấy tiền về",
          confirmed: true,
        }, { headers: { "X-Tenant-Id": "shop-a" } }),
    );
  });

  it("uses the reconcile endpoint when reconciliation is required", async () => {
    const row = baseRequest({
      status: "transferring",
      reconciliation_required: true,
      reconciliation_note: "Chưa xác định kết quả",
      allowed_actions: ["reconcile_refund"],
    });
    mockDetail(row);
    vi.mocked(api.post).mockResolvedValue({
      data: { data: { ...row, status: "completed" } },
    } as never);

    const { container } = render(
      <AfterSalesRefundDialog
        tenantId="shop-a"
        request={row}
        onClose={vi.fn()}
        onChanged={vi.fn()}
      />,
      { wrapper: QueryWrapper },
    );

    const dialog = await screen.findByRole("dialog");
    await within(dialog).findByText("Cần đối soát giao dịch hoàn tiền");
    fireEvent.change(within(dialog).getByLabelText("Mã giao dịch"), {
      target: { value: "TX-9" },
    });
    const input = container.querySelector('input[type="file"]') as HTMLInputElement;
    Object.defineProperty(input, "files", {
      configurable: true,
      value: [new File(["a"], "receipt.pdf", { type: "application/pdf" })],
    });
    fireEvent.change(input);
    fireEvent.click(
      within(dialog).getByLabelText(
        "Tôi xác nhận đã chuyển đúng số tiền đến tài khoản nhận tiền của khách hàng.",
      ),
    );
    vi.mocked(api.post).mockImplementation(async (url: string) => {
      if (url === "/admin/after-sales/evidence") {
        return { data: { data: { id: 12 } } } as never;
      }
      return { data: { data: { ...row, status: "completed" } } } as never;
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Xác nhận đã hoàn tiền" }));

    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith("/admin/after-sales/1/refund/reconcile", {
        outcome: "succeeded",
        bank_transaction_code: "TX-9",
        transfer_receipt_evidence_id: 12,
        confirmed: true,
      }, { headers: { "X-Tenant-Id": "shop-a" } }),
    );
  });
});
