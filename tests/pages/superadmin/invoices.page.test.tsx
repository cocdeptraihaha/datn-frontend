import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import api from "@/lib/api";
import { QueryWrapper, createSuperAdminAccess } from "../../support/test-utils";
import { SuperAdminAccessProvider } from "@/components/superadmin/SuperAdminAccess";
import PlatformInvoicesPage from "@/app/(app)/superadmin/invoices/page";

vi.mock("@/lib/api", () => ({
  TENANT_ID_KEY: "tenant_id",
  default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() },
}));
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("sonner", () => ({
  toast: { error: vi.fn(), success: vi.fn(), warning: vi.fn() },
}));

const invoiceRow = {
  id: 10,
  invoice_number: "INV-001",
  amount: "199000",
  refunded_amount: "0.00",
  status: "paid",
  billing_start: "2026-12-01",
  billing_end: "2026-12-31",
  paid_at: "2026-12-01T10:00:00Z",
  created_at: "2026-12-01T09:00:00Z",
  tenant: { id: "shop-a", name: "Shop A" },
  plan: { id: 1, name: "Basic" },
};

const pdfBlob = () => new Blob(["%PDF-1.4"], { type: "application/pdf" });

const createObjectURL = vi.fn((blob: Blob) => {
  void blob;
  return "blob:invoice-pdf";
});
const revokeObjectURL = vi.fn();
const originalCreateObjectURL = URL.createObjectURL;
const originalRevokeObjectURL = URL.revokeObjectURL;

const renderPage = (access = createSuperAdminAccess()) =>
  render(
    <SuperAdminAccessProvider initialAccess={access}>
      <PlatformInvoicesPage />
    </SuperAdminAccessProvider>,
    { wrapper: QueryWrapper },
  );

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  Object.defineProperty(URL, "createObjectURL", {
    configurable: true,
    writable: true,
    value: createObjectURL,
  });
  Object.defineProperty(URL, "revokeObjectURL", {
    configurable: true,
    writable: true,
    value: revokeObjectURL,
  });
  vi.mocked(api.get).mockImplementation((url: string) => {
    if (url === "/superadmin/invoices") {
      return Promise.resolve({ data: { data: [invoiceRow] } });
    }
    if (url === "/superadmin/invoices/10/pdf") {
      return Promise.resolve({ data: pdfBlob() });
    }
    return Promise.reject(new Error(`Unexpected GET ${url}`));
  });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  Object.defineProperty(URL, "createObjectURL", {
    configurable: true,
    writable: true,
    value: originalCreateObjectURL,
  });
  Object.defineProperty(URL, "revokeObjectURL", {
    configurable: true,
    writable: true,
    value: originalRevokeObjectURL,
  });
});

describe("superadmin invoices PDF action", () => {
  it("downloads the invoice PDF as a blob using billing.view", async () => {
    const anchorClicks: Array<{ href: string; download: string }> = [];
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      anchorClicks.push({
        href: this.getAttribute("href") ?? "",
        download: this.download,
      });
    });

    renderPage(createSuperAdminAccess({ permissions: ["billing.view"] }));
    await screen.findByText("INV-001");

    fireEvent.click(
      screen.getByRole("button", { name: "Tải PDF hóa đơn INV-001" }),
    );

    await waitFor(() =>
      expect(api.get).toHaveBeenCalledWith("/superadmin/invoices/10/pdf", {
        responseType: "blob",
      }),
    );
    await waitFor(() => expect(createObjectURL).toHaveBeenCalledTimes(1));
    expect(createObjectURL.mock.calls[0][0]).toBeInstanceOf(Blob);
    expect(anchorClicks).toEqual([{ href: "blob:invoice-pdf", download: "INV-001.pdf" }]);
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:invoice-pdf");
  });

  it("hides the page and PDF action without billing.view", async () => {
    renderPage(createSuperAdminAccess({ permissions: ["platform.view"] }));

    expect(
      await screen.findByText(/Bạn không có quyền xem hóa đơn nền tảng/),
    ).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Tải PDF hóa đơn/ })).toBeNull();
    expect(api.get).not.toHaveBeenCalled();
  });
  it("labels an all-sandbox page once and preserves payment status and demo invoice numbers", async () => {
    vi.mocked(api.get).mockResolvedValueOnce({
      data: { data: [{ ...invoiceRow, invoice_number: "DEMO-SIM-001", environment: "sandbox" }] },
    });
    renderPage();
    await screen.findByText("DEMO-SIM-001");

    expect(screen.getByText("Dữ liệu thử nghiệm trên trang này. Không phát sinh tiền thật.")).toBeTruthy();
    expect(screen.queryByText("Thử nghiệm", { exact: true })).toBeNull();
    expect(screen.getByRole("cell", { name: "Đã thanh toán", exact: true })).toBeTruthy();
  });

  it("distinguishes sandbox and real invoices when a page contains both", async () => {
    vi.mocked(api.get).mockResolvedValueOnce({
      data: {
        data: [
          { ...invoiceRow, invoice_number: "DEMO-SIM-001", environment: "sandbox" },
          { ...invoiceRow, id: 11, invoice_number: "INV-002", environment: "production" },
        ],
      },
    });
    renderPage();
    await screen.findByText("INV-002");

    expect(screen.queryByText("Dữ liệu thử nghiệm trên trang này. Không phát sinh tiền thật.")).toBeNull();
    expect(screen.getByText("Thử nghiệm", { exact: true })).toBeTruthy();
    expect(screen.getByText("Thật", { exact: true })).toBeTruthy();
  });

  it("filters invoices by cancelled status", async () => {
    renderPage();
    await screen.findByText("INV-001");

    expect(screen.getByRole("option", { name: "Đã hủy" })).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Trạng thái"), {
      target: { value: "cancelled" },
    });

    await waitFor(() => {
      const lastCall = vi
        .mocked(api.get)
        .mock.calls.filter(([url]) => url === "/superadmin/invoices")
        .at(-1);
      expect(lastCall?.[1]).toMatchObject({
        params: expect.objectContaining({ status: "cancelled", page: 1 }),
      });
    });
  });

  it("cancels a pending invoice from a confirmation showing its number and refreshes the list", async () => {
    const pendingRow = { ...invoiceRow, status: "pending", expires_at: new Date(Date.now() + 15 * 60_000).toISOString() };
    let listRequests = 0;
    vi.mocked(api.get).mockImplementation((url: string) => {
      if (url === "/superadmin/invoices") {
        listRequests += 1;
        return Promise.resolve({
          data: {
            data: [listRequests === 1 ? pendingRow : { ...pendingRow, status: "cancelled" }],
          },
        });
      }
      return Promise.reject(new Error(`Unexpected GET ${url}`));
    });
    vi.mocked(api.post).mockResolvedValue({
      data: { data: { ...pendingRow, status: "cancelled" } },
    } as never);

    renderPage();
    await screen.findByText("INV-001");

    fireEvent.click(screen.getByRole("button", { name: "Hủy hóa đơn" }));
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByText("Hủy hóa đơn INV-001")).toBeTruthy();
    expect(within(dialog).getByText(/Hóa đơn INV-001/)).toBeTruthy();

    fireEvent.click(within(dialog).getByRole("button", { name: "Hủy hóa đơn" }));

    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith("/superadmin/invoices/10/cancel"),
    );
    await waitFor(() => expect(listRequests).toBe(2));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    const table = screen.getByRole("table");
    expect(within(table).getByText("Đã hủy")).toBeTruthy();
  });

  it("hides cancel for non-pending invoices and users without billing.manage", async () => {
    const pendingRow = { ...invoiceRow, status: "pending", expires_at: new Date(Date.now() + 15 * 60_000).toISOString() };
    vi.mocked(api.get).mockImplementation((url: string) => {
      if (url === "/superadmin/invoices") {
        return Promise.resolve({ data: { data: [pendingRow] } });
      }
      return Promise.reject(new Error(`Unexpected GET ${url}`));
    });

    renderPage(createSuperAdminAccess({ permissions: ["billing.view"] }));
    await screen.findByText("INV-001");
    expect(screen.queryByRole("button", { name: "Hủy hóa đơn" })).toBeNull();
  });

  it("shows cancel only for pending invoices when billing.manage is granted", async () => {
    renderPage(createSuperAdminAccess({ permissions: ["billing.view", "billing.manage"] }));
    await screen.findByText("INV-001");
    expect(screen.queryByRole("button", { name: "Hủy hóa đơn" })).toBeNull();
  });

  it("hides the create invoice action from billing managers while keeping other actions", async () => {
    renderPage(createSuperAdminAccess({ permissions: ["billing.view", "billing.manage"] }));
    await screen.findByText("INV-001");

    expect(screen.queryByRole("button", { name: "Tạo hóa đơn" })).toBeNull();
    expect(screen.getByRole("button", { name: "Làm mới" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Tải PDF hóa đơn INV-001" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Chi tiết" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Hoàn phí/i })).toBeNull();
  });

  it("does not expose merchant pay/instructions or refunds in any list row", async () => {
    const variants = [
      { id: 1, status: "paid", refunded_amount: "199000.00" },
      { id: 2, status: "paid", refunded_amount: "50000.00" },
      { id: 3, status: "expired", refunded_amount: "0.00" },
      { id: 4, status: "pending", expires_at: null, refunded_amount: "0.00" },
      { id: 5, status: "pending", expires_at: "2000-01-01T00:00:00Z", refunded_amount: "0.00" },
    ];
    vi.mocked(api.get).mockResolvedValue({
      data: { data: variants.map(row => ({ ...invoiceRow, ...row, invoice_number: "REF-" + row.id })) },
    });
    renderPage();
    await screen.findByText("REF-1");
    expect(within(screen.getByRole("table")).queryByRole("button", { name: /Hoàn phí/i })).toBeNull();
    expect(screen.getAllByRole("button", { name: "Chi tiết" })).toHaveLength(variants.length);
    for (const name of ["Hủy hóa đơn", "Hướng dẫn thanh toán", "Thanh toán sandbox"]) {
      expect(screen.queryByRole("button", { name })).toBeNull();
    }
    expect(within(screen.getByText("REF-5").closest("tr")!).getByText("Hết hạn")).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Trạng thái"), { target: { value: "expired" } });
    await waitFor(() => expect(api.get).toHaveBeenCalledWith("/superadmin/invoices", {
      params: expect.objectContaining({ status: "expired", page: 1 }),
    }));
  });

  it("opens refund from fresh invoice detail, then refreshes detail and list after confirmation", async () => {
    let listRequests = 0;
    let detailRequests = 0;
    let refundedAmount = "50000.00";
    vi.mocked(api.get).mockImplementation(async (url: string) => {
      if (url === "/superadmin/invoices") {
        listRequests += 1;
        return { data: { data: [invoiceRow] } };
      }
      if (url === "/superadmin/invoices/10/reconcile") {
        detailRequests += 1;
        return {
          data: { data: {
            invoice: { ...invoiceRow, environment: "sandbox", refunded_amount: refundedAmount },
            status: "matched",
          } },
        };
      }
      throw new Error(`Unexpected GET ${url}`);
    });
    vi.mocked(api.post).mockImplementation(async () => {
      refundedAmount = invoiceRow.amount;
      return { data: { data: {} } };
    });

    renderPage();
    await screen.findByText("INV-001");
    fireEvent.click(screen.getByRole("button", { name: "Chi tiết" }));
    const detail = screen.getByRole("dialog", { name: "Chi tiết hóa đơn INV-001" });
    fireEvent.click(await within(detail).findByRole("button", { name: "Ghi nhận hoàn phí" }));
    const refund = screen.getByRole("dialog", { name: "Ghi nhận hoàn phí hóa đơn INV-001" });
    expect(screen.getAllByRole("dialog")).toHaveLength(1);
    expect(within(refund).getByText(/không chuyển tiền thật/)).toBeTruthy();
    expect((within(refund).getByLabelText(/Số tiền hoàn/) as HTMLInputElement).value).toBe("149000");
    expect(api.post).not.toHaveBeenCalled();
    fireEvent.change(within(refund).getByLabelText(/Lý do hoàn phí/), { target: { value: "Thanh toán trùng" } });
    fireEvent.click(within(refund).getByRole("button", { name: "Xác nhận hoàn phí" }));

    await waitFor(() => expect(api.post).toHaveBeenCalledExactlyOnceWith(
      "/superadmin/invoices/10/refund",
      { amount: 149000, reason: "Thanh toán trùng", idempotency_key: expect.stringMatching(/^refund-/) },
    ));
    await waitFor(() => {
      expect(listRequests).toBe(2);
      expect(detailRequests).toBe(2);
      const updatedDetail = screen.getByRole("dialog", { name: "Chi tiết hóa đơn INV-001" });
      expect(within(updatedDetail).getByText("Lịch sử giao dịch")).toBeTruthy();
      expect(within(updatedDetail).queryByRole("button", { name: "Ghi nhận hoàn phí" })).toBeNull();
    });
  });

  it.each([
    ["a viewer", ["billing.view"], {}],
    ["a fully refunded invoice", ["billing.view", "billing.manage"], { refunded_amount: "199000.00" }],
    ["an unpaid invoice", ["billing.view", "billing.manage"], { status: "pending" }],
    ["a non-sandbox invoice", ["billing.view", "billing.manage"], { environment: "live" }],
    ["missing refund balance", ["billing.view", "billing.manage"], { refunded_amount: undefined }],
    ["the wrong invoice", ["billing.view", "billing.manage"], { id: 99 }],
  ] as const)("hides the detail refund action for %s", async (_, permissions, fields) => {
    vi.mocked(api.get).mockImplementation(async (url: string) => {
      if (url === "/superadmin/invoices") return { data: { data: [invoiceRow] } };
      if (url === "/superadmin/invoices/10/reconcile") {
        return {
          data: { data: {
            invoice: { ...invoiceRow, environment: "sandbox", ...fields },
            status: "matched",
          } },
        };
      }
      throw new Error(`Unexpected GET ${url}`);
    });
    renderPage(createSuperAdminAccess({ permissions: [...permissions] }));
    await screen.findByText("INV-001");
    fireEvent.click(screen.getByRole("button", { name: "Chi tiết" }));
    const detail = screen.getByRole("dialog", { name: "Chi tiết hóa đơn INV-001" });
    await within(detail).findByText("Lịch sử giao dịch");
    expect(within(detail).queryByRole("button", { name: "Ghi nhận hoàn phí" })).toBeNull();
    expect(api.post).not.toHaveBeenCalled();
  });

  it("closes an open cancellation at the exact deadline without writing", async () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(new Date("2026-12-27T09:00:00Z"));
      const pending = { ...invoiceRow, status: "pending", expires_at: "2026-12-27T09:15:00Z" };
      vi.mocked(api.get).mockResolvedValue({ data: { data: [pending] } });
      renderPage();
      await act(async () => { await vi.advanceTimersByTimeAsync(1); });
      await act(async () => { await vi.advanceTimersByTimeAsync(899_998); });
      fireEvent.click(screen.getByRole("button", { name: "Hủy hóa đơn" }));
      expect(screen.getByRole("dialog")).toBeTruthy();
      await act(async () => { await vi.advanceTimersByTimeAsync(1); });
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(screen.queryByRole("button", { name: "Hủy hóa đơn" })).toBeNull();
      expect(within(screen.getByRole("table")).getByText("Hết hạn")).toBeTruthy();
      expect(screen.getByRole("button", { name: "Tải PDF hóa đơn INV-001" })).toBeTruthy();
      expect(api.post).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });
});
