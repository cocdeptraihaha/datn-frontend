import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import api from "@/lib/api";
import { toast } from "sonner";
import { QueryWrapper } from "../../../support/test-utils";
import RefundInvoiceDialog from "@/features/superadmin/invoices/RefundInvoiceDialog";
import PayInvoiceDialog from "@/features/superadmin/invoices/PayInvoiceDialog";
import CreateInvoiceDialog from "@/features/superadmin/invoices/CreateInvoiceDialog";
import CancelInvoiceDialog from "@/features/superadmin/invoices/CancelInvoiceDialog";
import type { InvoiceRow } from "@/features/superadmin/invoices/types";

vi.mock("@/lib/api", () => ({
  default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() },
}));
vi.mock("sonner", () => ({
  toast: { error: vi.fn(), success: vi.fn(), warning: vi.fn() },
}));

const invoice: InvoiceRow = {
  id: 10,
  invoice_number: "INV-001",
  amount: "199000",
  refunded_amount: null,
  status: "paid",
  billing_start: null,
  billing_end: null,
  paid_at: null,
  created_at: null,
  tenant: { id: "shop-a", name: "Shop A" },
  plan: null,
};

const pendingInvoice: InvoiceRow = {
  ...invoice,
  status: "pending",
};

describe("superadmin invoice dialogs", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(api.post).mockResolvedValue({ data: { data: {} } });
    vi.mocked(api.get).mockImplementation((url: string) => {
      if (url === "/superadmin/tenants" || url === "/superadmin/plans") {
        return Promise.resolve({ data: { data: [] } });
      }
      return Promise.reject(new Error(`Unexpected GET ${url}`));
    });
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("validates refund fields before posting and posts an idempotent refund", async () => {
    const onDone = vi.fn();
    render(<RefundInvoiceDialog invoice={invoice} onClose={vi.fn()} onDone={onDone} />);

    fireEvent.change(screen.getByLabelText(/Số tiền hoàn/), { target: { value: "300000" } });
    fireEvent.click(screen.getByRole("button", { name: "Xác nhận hoàn phí" }));
    expect(await screen.findByText(/Không vượt quá/)).toBeTruthy();
    expect(api.post).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText(/Số tiền hoàn/), { target: { value: "50000" } });
    fireEvent.click(screen.getByRole("button", { name: "Xác nhận hoàn phí" }));
    expect(await screen.findByText("Vui lòng nhập lý do hoàn phí.")).toBeTruthy();
    expect(api.post).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText(/Lý do hoàn phí/), { target: { value: "Hoàn một phần" } });
    fireEvent.click(screen.getByRole("button", { name: "Xác nhận hoàn phí" }));

    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    expect(api.post).toHaveBeenCalledWith(
      "/superadmin/invoices/10/refund",
      expect.objectContaining({
        amount: 50000,
        reason: "Hoàn một phần",
        idempotency_key: expect.stringMatching(/^refund-/),
      }),
    );
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it("keeps refund fields intact when the API rejects the request", async () => {
    vi.mocked(api.post).mockRejectedValue({
      response: { status: 422, data: { message: "Số tiền hoàn không hợp lệ.", errors: { amount: ["Vượt số tiền đã trả"] } } },
    });
    render(<RefundInvoiceDialog invoice={invoice} onClose={vi.fn()} onDone={vi.fn()} />);

    fireEvent.change(screen.getByLabelText(/Lý do hoàn phí/), { target: { value: "Lý do giữ lại" } });
    fireEvent.click(screen.getByRole("button", { name: "Xác nhận hoàn phí" }));

    expect(await screen.findByText("Vượt số tiền đã trả")).toBeTruthy();
    expect((screen.getByLabelText(/Số tiền hoàn/) as HTMLInputElement).value).toBe("199000");
    expect((screen.getByLabelText(/Lý do hoàn phí/) as HTMLTextAreaElement).value).toBe("Lý do giữ lại");
  });

  it("closes payment dialog without creating a request and posts with an idempotency key on confirm", async () => {
    const onClose = vi.fn();
    const { unmount } = render(<PayInvoiceDialog invoice={invoice} onClose={onClose} onDone={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Hủy" }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(api.post).not.toHaveBeenCalled();
    unmount();

    const onDone = vi.fn();
    render(<PayInvoiceDialog invoice={invoice} onClose={vi.fn()} onDone={onDone} />);
    fireEvent.click(screen.getByRole("button", { name: "Thanh toán sandbox" }));

    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    expect(api.post).toHaveBeenCalledWith(
      "/superadmin/invoices/10/pay",
      expect.objectContaining({ idempotency_key: expect.stringMatching(/^pay-/) }),
    );
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it("requires a tenant when creating an invoice and does not post on cancel", async () => {
    const onClose = vi.fn();
    render(
      <CreateInvoiceDialog initialTenantId={null} onClose={onClose} onDone={vi.fn()} />,
      { wrapper: QueryWrapper },
    );

    fireEvent.click(screen.getByRole("button", { name: "Tạo hóa đơn" }));
    expect(await screen.findByText("Vui lòng chọn cửa hàng.")).toBeTruthy();
    expect(api.post).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Hủy" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("cancels a pending invoice with an empty body and prevents duplicate submits", async () => {
    let resolvePost: (value: unknown) => void = () => {};
    vi.mocked(api.post).mockReturnValue(
      new Promise((resolve) => {
        resolvePost = resolve;
      }) as never,
    );
    const onDone = vi.fn();
    render(<CancelInvoiceDialog invoice={pendingInvoice} onClose={vi.fn()} onDone={onDone} />);

    expect(screen.getByText("Hủy hóa đơn INV-001")).toBeTruthy();
    const confirm = screen.getByRole("button", { name: "Hủy hóa đơn" }) as HTMLButtonElement;
    fireEvent.click(confirm);
    fireEvent.click(confirm);

    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    expect(api.post).toHaveBeenCalledWith("/superadmin/invoices/10/cancel");
    expect(confirm.disabled).toBe(true);

    resolvePost({ data: { data: { ...pendingInvoice, status: "cancelled" } } });
    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
    expect(toast.success).toHaveBeenCalledWith("Đã hủy hóa đơn.");
  });

  it("shows API errors and keeps the dialog open when cancellation fails", async () => {
    vi.mocked(api.post).mockRejectedValue({
      response: {
        status: 422,
        data: { message: "Hóa đơn không còn ở trạng thái chờ thanh toán." },
      },
    });
    const onDone = vi.fn();
    render(<CancelInvoiceDialog invoice={pendingInvoice} onClose={vi.fn()} onDone={onDone} />);

    fireEvent.click(screen.getByRole("button", { name: "Hủy hóa đơn" }));

    expect(
      await screen.findByText("Hóa đơn không còn ở trạng thái chờ thanh toán."),
    ).toBeTruthy();
    expect(onDone).not.toHaveBeenCalled();
    expect(toast.error).toHaveBeenCalledWith(
      "Hóa đơn không còn ở trạng thái chờ thanh toán.",
    );
    await waitFor(() =>
      expect(
        (screen.getByRole("button", { name: "Hủy hóa đơn" }) as HTMLButtonElement).disabled,
      ).toBe(false),
    );
  });
});
